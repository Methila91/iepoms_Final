// Creating, editing and searching orders, and order file links.
import { prisma } from "@/lib/prisma";
import { config } from "@/lib/config";
import { ValidationError, WorkflowError, HttpError } from "@/lib/errors";
import { audit, notifyWorkflow } from "@/lib/audit";
import { ORDER_INCLUDE, FINAL_STATUSES } from "@/lib/present";
import { visibleOrdersWhere } from "@/lib/policy";
import { validate, dayRange } from "@/lib/validate";
import { saveImage, detectImage, mediaUrl, mediaIdFromUrl, deleteImageFile } from "@/lib/media";
import { applyOrPropose } from "@/lib/prices";
export { changePrices } from "@/lib/prices";

/** Next order code: ORD-<year>-<4 digits>, counting up within the year. */
async function nextCode(tx) {
  const year = new Date().getUTCFullYear();
  const last = await tx.order.findFirst({ where: { orderCode: { startsWith: `ORD-${year}-` } }, orderBy: { orderCode: "desc" }, select: { orderCode: true } });
  const n = last ? Number(last.orderCode.slice(-4)) + 1 : 1;
  return `ORD-${year}-${String(n).padStart(4, "0")}`;
}

/**
 * Check the service lines and calculate prices. Prices always come from the database
 * (never from the browser) and are saved on the line, so later price changes do not alter old orders.
 */
async function prepareItems(tx, items) {
  const lines = items.filter((i) => (i.serviceId ?? "") !== "" || (i.quantity ?? "") !== "");
  if (!lines.length) throw new ValidationError({ items: ["Add at least one service line."] });
  if (lines.length > config.maxItems) throw new ValidationError({ items: [`An order can have at most ${config.maxItems} lines.`] });
  const prepared = [];
  let totalCents = 0;
  const hours = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const n = i + 1;
    const service = await tx.service.findUnique({ where: { id: Number(line.serviceId) || 0 } });
    if (!service || !service.isActive) throw new ValidationError({ items: [`Line ${n}: please choose an active service.`] });
    const qty = Number(line.quantity);
    if (!Number.isInteger(qty) || qty < 1 || qty > config.maxQuantity) {
      throw new ValidationError({ items: [`Line ${n}: quantity must be a whole number from 1 to ${config.maxQuantity}.`] });
    }
    const instructions = String(line.instructions || "").trim();
    if (instructions.length > 1000) throw new ValidationError({ items: [`Line ${n}: notes must not exceed 1,000 characters.`] });
    const priceCents = Math.round(Number(service.unitPrice) * 100);
    const lineCents = priceCents * qty;
    totalCents += lineCents;
    hours.push(service.turnaroundHours);
    prepared.push({ serviceId: service.id, quantity: qty, unitPrice: (priceCents / 100).toFixed(2), lineTotal: (lineCents / 100).toFixed(2), instructions: instructions || null });
  }
  return { prepared, total: (totalCents / 100).toFixed(2), hours };
}

/** Due time = received time + the longest turnaround among the order's services. */
export function dueFrom(receivedAt, hours) {
  return new Date(receivedAt.getTime() + Math.max(...hours) * 3600 * 1000);
}

async function checkClient(tx, clientId, currentClientId) {
  const client = await tx.client.findUnique({ where: { id: Number(clientId) || 0 } });
  // An inactive client cannot be chosen for new orders, but an existing order may keep it.
  if (!client || (!client.isActive && client.id !== currentClientId)) throw new ValidationError({ clientId: ["Please choose an active client."] });
  return client;
}

export const ORDER_RULES = {
  clientId: "required|integer",
  title: "required|max:150",
  instructions: "nullable|max:5000",
  priority: "required|in:low,normal,high,urgent",
  returnFormat: "required|in:JPG,PNG,PSD,TIFF",
  receivedAt: "nullable|datetime",
};
export const ORDER_LABELS = { clientId: "Client", title: "Order title", returnFormat: "Return format", receivedAt: "Received time" };

/** Create an order (staff or client portal) with its lines; returns the new order. */
export async function createOrder({ data, items, actor, source = "staff", receivedAt = null, files = [], ip = null }) {
  return prisma.$transaction(async (tx) => {
    const client = await checkClient(tx, data.clientId);
    const { prepared, total, hours } = await prepareItems(tx, items);
    const now = new Date();
    const received = receivedAt || now;
    if (received > new Date(now.getTime() + 60000)) throw new ValidationError({ receivedAt: ["The received time cannot be in the future."] });
    const code = await nextCode(tx);
    const order = await tx.order.create({
      data: {
        orderCode: code,
        clientId: client.id,
        title: data.title,
        instructions: data.instructions || null,
        status: "new",
        confirmation: source === "portal" ? "pending" : "confirmed", // client orders wait for the company (v5)
        confirmedAt: source === "portal" ? null : now,
        confirmedById: source === "portal" ? null : actor.id,
        source,
        priority: data.priority || "normal",
        returnFormat: data.returnFormat,
        receivedAt: received,
        dueAt: dueFrom(received, hours),
        totalAmount: total,
        createdById: actor.id,
        createdAt: now,
        updatedAt: now,
        items: { create: prepared.map((p) => ({ ...p, createdAt: now, updatedAt: now })) },
      },
      include: { client: { select: { id: true, name: true } } },
    });
    for (const f of files) {
      const file = await tx.orderFile.create({ data: { orderId: order.id, roundNo: 1, kind: "source", url: f.url, originalName: f.originalName, fileFormat: f.fileFormat, addedById: actor.id, createdAt: now } });
      await audit(tx, { action: "file.added", orderId: order.id, actorId: actor.id, details: { kind: "source", name: f.originalName, round: 1 }, entityType: "file", entityId: file.id, ip });
    }
    await audit(tx, { action: "order.created", orderId: order.id, actorId: actor.id, to: "new", details: { order_code: code, items: prepared.length, total: Number(total) }, ip });
    await notifyWorkflow(tx, "created", order, actor.id);
    return order;
  });
}

/**
 * Edit a New order. Title, notes, priority and format change at once. A change of services or quantities
 * follows the fair price rule (lib/prices.js): on a confirmed order a HIGHER total becomes a proposal the
 * client must accept; a lower total applies and the client is notified. priceReason = reason for the client.
 */
export async function updateOrder({ orderId, data, items, actor, receivedAt = null, priceReason = "", ip = null }) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId } });
    if (!order) throw new HttpError(404, "Order not found.");
    if (order.status !== "new") throw new WorkflowError("Only orders with status New can be edited.");
    await checkClient(tx, data.clientId, order.clientId);
    const { prepared, hours } = await prepareItems(tx, items);
    const received = receivedAt || order.receivedAt;
    if (received > new Date(Date.now() + 60000)) throw new ValidationError({ receivedAt: ["The received time cannot be in the future."] });
    const names = new Map((await tx.service.findMany({ where: { id: { in: prepared.map((p) => p.serviceId) } }, select: { id: true, name: true } })).map((sv) => [sv.id, sv.name]));
    // A service already on the order keeps its agreed price per image; only new services use the catalogue price.
    const agreed = new Map((await tx.orderItem.findMany({ where: { orderId } })).map((i) => [i.serviceId, Math.round(Number(i.unitPrice) * 100)]));
    const newLines = prepared.map((p) => {
      const c = agreed.has(p.serviceId) ? agreed.get(p.serviceId) : Math.round(Number(p.unitPrice) * 100);
      return { ...p, serviceName: names.get(p.serviceId), unitPrice: c / 100, lineTotal: (c * p.quantity) / 100 };
    });
    let price;
    try {
      price = await applyOrPropose(tx, { order, newLines, reason: priceReason, actor, ip });
    } catch (e) {
      if (e instanceof ValidationError && e.fields && e.fields.reason) throw new ValidationError({ priceReason: e.fields.reason });
      throw e;
    }
    const dueAt = order.dueOverridden || price.mode === "pending" ? order.dueAt : dueFrom(received, hours);
    await tx.order.update({
      where: { id: orderId },
      data: { clientId: Number(data.clientId), title: data.title, instructions: data.instructions || null, priority: data.priority, returnFormat: data.returnFormat, receivedAt: received, dueAt },
    });
    await audit(tx, { action: "order.updated", orderId, actorId: actor.id, from: "new", to: "new", details: { items: prepared.length, price: price.mode, due_at: dueAt, due_kept: order.dueOverridden }, ip });
    const updated = await tx.order.findUnique({ where: { id: orderId } });
    return { ...updated, priceMode: price.mode, clientCanAnswer: price.clientCanAnswer };
  });
}

export const FILE_RULES = {
  url: "required|max:2048|https",
  originalName: "required|max:255",
  fileFormat: "required|in:JPG,PNG,PSD,TIFF,RAW,OTHER",
  sizeMb: "nullable|numeric|min_value:0|max_value:100000",
};
export const FILE_LABELS = { url: "File link", originalName: "File name", fileFormat: "Format", sizeMb: "Size (MB)" };

/** Add a file link to the current round. kind: "source" (Admin) or "output" (assigned editor). */
export async function addFile({ order, kind, input, actor, ip }) {
  const f = validate(input, FILE_RULES, FILE_LABELS);
  return prisma.$transaction(async (tx) => {
    const round = order.revisionCount + 1;
    const file = await tx.orderFile.create({
      data: {
        orderId: order.id,
        roundNo: round,
        kind,
        url: f.url,
        originalName: f.originalName,
        fileFormat: f.fileFormat,
        sizeBytes: f.sizeMb ? BigInt(Math.round(Number(f.sizeMb) * 1048576)) : null,
        addedById: actor.id,
        createdAt: new Date(),
      },
    });
    await audit(tx, { action: "file.added", orderId: order.id, actorId: actor.id, details: { kind, name: f.originalName, round }, entityType: "file", entityId: file.id, ip });
    return file;
  });
}

/**
 * Uploaded photos: save each picture for this order and add it to the current round,
 * exactly like a link (kind "source" or "output"), with url /api/media/{id}.
 */
export async function addUploadedFiles({ order, kind, files, actor, ip }) {
  const already = await prisma.mediaFile.count({ where: { orderId: order.id } });
  if (already + files.length > config.maxPhotosPerOrder) throw new ValidationError({ file: [`An order can have at most ${config.maxPhotosPerOrder} uploaded pictures.`] });
  const round = order.revisionCount + 1;
  const saved = [];
  for (const f of files) {
    const media = await saveImage({ buffer: f.buffer, name: f.name, orderId: order.id, userId: actor.id });
    const file = await prisma.$transaction(async (tx) => {
      const row = await tx.orderFile.create({
        data: { orderId: order.id, roundNo: round, kind, url: mediaUrl(media.id), originalName: f.name, fileFormat: detectImage(f.buffer).format, sizeBytes: BigInt(f.buffer.length), addedById: actor.id, createdAt: new Date() },
      });
      await audit(tx, { action: "file.added", orderId: order.id, actorId: actor.id, details: { kind, name: f.name, round, uploaded: true }, entityType: "file", entityId: row.id, ip });
      return row;
    });
    saved.push({ id: file.id, url: file.url, name: f.name });
  }
  return saved;
}

export async function removeFile({ order, fileId, actor, ip }) {
  const media = await prisma.$transaction(async (tx) => {
    const file = await tx.orderFile.findFirst({ where: { id: fileId, orderId: order.id } });
    if (!file) throw new HttpError(404, "File not found.");
    if (FINAL_STATUSES.includes(order.status)) throw new WorkflowError("Files of a delivered or cancelled order cannot be removed.");
    await tx.orderFile.delete({ where: { id: file.id } });
    // The audit entry keeps the name and link, so the removal stays traceable.
    await audit(tx, { action: "file.removed", orderId: order.id, actorId: actor.id, details: { kind: file.kind, name: file.originalName, url: file.url, round: file.roundNo }, entityType: "file", entityId: file.id, ip });
    // An uploaded picture of this order is deleted too (v6).
    const mediaId = mediaIdFromUrl(file.url);
    if (!mediaId) return null;
    const m = await tx.mediaFile.findFirst({ where: { id: mediaId, orderId: order.id } });
    if (m) await tx.mediaFile.delete({ where: { id: m.id } });
    return m;
  });
  if (media) await deleteImageFile(media); // after the database change succeeded
}

/** Order list with filters, limited to what the user may see. */
export async function searchOrders(user, q = {}, pageSize = 20) {
  const and = [visibleOrdersWhere(user)];
  const text = String(q.q || "").trim().slice(0, 60);
  if (text) and.push({ OR: [{ orderCode: { contains: text } }, { title: { contains: text } }, { client: { name: { contains: text } } }] });
  if (q.status === "active") and.push({ status: { notIn: ["delivered", "cancelled"] } });
  else if (q.status === "awaiting") and.push({ status: "new", confirmation: "pending" }); // waiting for confirmation (v5)
  else if (q.status) and.push({ status: q.status });
  if (q.priority) and.push({ priority: q.priority });
  if (q.clientId) and.push({ clientId: Number(q.clientId) || -1 });
  if (q.editorId) and.push({ assignedEditorId: Number(q.editorId) || -1 });
  if (q.overdue === "1") and.push({ status: { notIn: ["delivered", "cancelled"] }, dueAt: { lt: new Date() } });
  const [from, to] = dayRange(q.from, q.to);
  if (from) and.push({ receivedAt: { gte: from } });
  if (to) and.push({ receivedAt: { lt: to } });
  const where = { AND: and };
  const orderBy = q.sort === "due" ? { dueAt: "asc" } : q.sort === "received" ? { receivedAt: "desc" } : { id: "desc" };
  const page = Math.max(1, Number(q.page) || 1);
  const [total, rows] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({ where, orderBy, skip: (page - 1) * pageSize, take: pageSize, include: ORDER_INCLUDE }),
  ]);
  return { rows, total, page, pages: Math.max(1, Math.ceil(total / pageSize)) };
}

/* ------------------------------------------------------------------ v7: price change and order removal */

/**
 * Admin changes the price per image of an order's lines (any status). The order total is recalculated.
 * prices: [{ id: <order item id>, unitPrice: "1.50" }]
 */
/**
 * Admin removes an order completely: lines, files, assignments, reviews, revisions, deliveries and
 * notifications are deleted. The audit log keeps its history (it is locked) and records the removal.
 */
export async function deleteOrder({ orderId, actor, ip }) {
  const media = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { client: { select: { name: true } } } });
    if (!order) throw new HttpError(404, "Order not found.");
    const photos = await tx.mediaFile.findMany({ where: { orderId } });
    await tx.mediaFile.deleteMany({ where: { orderId } });
    await tx.priceChange.deleteMany({ where: { orderId } });
    await tx.notification.deleteMany({ where: { orderId } });
    await tx.review.deleteMany({ where: { orderId } });
    await tx.delivery.deleteMany({ where: { orderId } });
    await tx.qcReview.deleteMany({ where: { orderId } });
    await tx.revision.deleteMany({ where: { orderId } });
    await tx.assignment.deleteMany({ where: { orderId } });
    await tx.orderFile.deleteMany({ where: { orderId } });
    await tx.orderItem.deleteMany({ where: { orderId } });
    await tx.order.delete({ where: { id: orderId } });
    await audit(tx, { action: "order.deleted", actorId: actor.id, from: order.status, details: { order_code: order.orderCode, title: order.title, client: order.client ? order.client.name : null, total: Number(order.totalAmount) }, entityType: "order", entityId: orderId, ip });
    return { photos, code: order.orderCode };
  });
  for (const m of media.photos) await deleteImageFile(m); // after the database change succeeded
  return media.code;
}
