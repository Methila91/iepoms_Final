// Fair price changes (v10). The rule, in one place:
//
//   1. Before the company confirms a client's order, the price is still a quote: a change applies at once
//      and the client is notified with the old and new total.
//   2. After confirmation (and for orders the staff entered, which are confirmed at once) the price is an
//      agreement:
//        - a LOWER total applies at once and the client is notified;
//        - a HIGHER total is only a PROPOSAL. The old price stays until the client accepts it in the portal
//          (or the Admin records the client's agreement given by email/phone, with a note). The client may
//          decline: then the old price stays. The Admin may withdraw it.
//   3. Delivered or cancelled orders are locked: their price cannot change.
//   4. Only one proposal can wait per order. Every change is kept in price_changes and in the audit log.
import { prisma } from "@/lib/prisma";
import { config } from "@/lib/config";
import { ValidationError, WorkflowError, HttpError } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { FINAL_STATUSES } from "@/lib/present";

const cents = (v) => Math.round(Number(v) * 100);
const usd = (c) => `$${(c / 100).toFixed(2)}`;
export const REASON_MIN = 5;

/** The order's lines as plain data (what is stored in old_lines / new_lines). */
export async function currentLines(db, orderId) {
  const items = await db.orderItem.findMany({ where: { orderId }, include: { service: { select: { name: true } } }, orderBy: { id: "asc" } });
  return items.map((i) => ({ id: i.id, serviceId: i.serviceId, serviceName: i.service.name, quantity: i.quantity, unitPrice: Number(i.unitPrice), lineTotal: Number(i.lineTotal), instructions: i.instructions }));
}

const totalCents = (lines) => lines.reduce((s, l) => s + cents(l.lineTotal), 0);
const moneyKey = (lines) => JSON.stringify(lines.map((l) => [Number(l.serviceId), Number(l.quantity), cents(l.unitPrice)]));
const stripIds = (lines) => lines.map(({ id, ...rest }) => ({ ...rest, unitPrice: Number(rest.unitPrice), lineTotal: Number(rest.lineTotal) }));

async function clientUserIds(db, clientId) {
  return (await db.user.findMany({ where: { role: "client", clientId, isActive: true }, select: { id: true } })).map((u) => u.id);
}
async function adminIds(db) {
  return (await db.user.findMany({ where: { role: "admin", isActive: true }, select: { id: true } })).map((u) => u.id);
}
async function notify(db, ids, order, type, title, link) {
  if (!ids.length) return;
  await db.notification.createMany({ data: ids.map((userId) => ({ userId, orderId: order.id, type, title: title.slice(0, 200), link, isRead: false, createdAt: new Date() })) });
}
const portalLink = (o) => `/portal/orders/${o.id}`;
const staffLink = (o) => `/orders/${o.id}`;

async function writeLines(db, order, lines) {
  const now = new Date();
  const data = (l) => ({ serviceId: Number(l.serviceId), quantity: Number(l.quantity), unitPrice: (cents(l.unitPrice) / 100).toFixed(2), lineTotal: (cents(l.lineTotal) / 100).toFixed(2), instructions: l.instructions || null, updatedAt: now });
  const existing = await db.orderItem.findMany({ where: { orderId: order.id }, orderBy: { id: "asc" } });
  if (existing.length === lines.length && existing.every((e, i) => e.serviceId === Number(lines[i].serviceId))) {
    // Same services in the same order: update the lines in place (their ids stay the same).
    for (let i = 0; i < lines.length; i++) await db.orderItem.update({ where: { id: existing[i].id }, data: data(lines[i]) });
    return;
  }
  await db.orderItem.deleteMany({ where: { orderId: order.id } });
  await db.orderItem.createMany({ data: lines.map((l) => ({ ...data(l), orderId: order.id, createdAt: now })) });
}

/** Due time after accepted line changes: received time + the longest turnaround (unless an Admin set it by hand). */
async function dueAfter(db, order, lines) {
  if (order.dueOverridden) return order.dueAt;
  const services = await db.service.findMany({ where: { id: { in: lines.map((l) => Number(l.serviceId)) } }, select: { turnaroundHours: true } });
  const hours = Math.max(...services.map((s) => s.turnaroundHours), 1);
  return new Date(order.receivedAt.getTime() + hours * 3600 * 1000);
}

export async function pendingChange(db, orderId) {
  return db.priceChange.findFirst({ where: { orderId, status: "pending" } });
}

/**
 * Apply new lines now or turn them into a proposal, following the rule above.
 * newLines: [{serviceId, serviceName, quantity, unitPrice, lineTotal, instructions}]
 * Returns { mode: "none" | "applied" | "pending", from, to } (totals in cents).
 */
export async function applyOrPropose(db, { order, newLines, reason, actor, ip, recomputeDue = false }) {
  if (FINAL_STATUSES.includes(order.status)) throw new WorkflowError(`Order ${order.orderCode} is ${order.status}: its price is locked.`);
  const oldLines = await currentLines(db, order.id);
  const from = totalCents(oldLines);
  const to = totalCents(newLines);
  const sameMoney = moneyKey(oldLines) === moneyKey(newLines);
  if (sameMoney) {
    // Only notes on the lines changed: save them, nothing to agree on.
    if (JSON.stringify(oldLines.map((l) => l.instructions || null)) !== JSON.stringify(newLines.map((l) => l.instructions || null))) await writeLines(db, order, newLines);
    return { mode: "none", from, to };
  }
  if (await pendingChange(db, order.id)) throw new WorkflowError("A price proposal is still waiting for the client. Withdraw it first, or wait for the client's answer.");
  const why = String(reason || "").trim();
  const agreed = order.confirmation === "confirmed";
  const needsConsent = agreed && to > from;
  if (why.length < REASON_MIN && (needsConsent || agreed)) throw new ValidationError({ reason: [`Write a short reason for the client (at least ${REASON_MIN} characters).`] });
  const record = { orderId: order.id, oldTotal: (from / 100).toFixed(2), newTotal: (to / 100).toFixed(2), oldLines: JSON.stringify(stripIds(oldLines)), newLines: JSON.stringify(stripIds(newLines)), reason: (why || "Order details updated before confirmation").slice(0, 500), proposedById: actor.id, createdAt: new Date() };
  const clients = await clientUserIds(db, order.clientId);

  if (needsConsent) {
    await db.priceChange.create({ data: { ...record, status: "pending" } });
    await audit(db, { action: "order.price_proposed", orderId: order.id, actorId: actor.id, from: order.status, to: order.status, details: { total_before: from / 100, total_after: to / 100, reason: record.reason }, ip });
    await notify(db, clients, order, "client.price_proposal", `New price proposed for ${order.orderCode}: ${usd(from)} → ${usd(to)}. Please accept or decline.`, portalLink(order));
    return { mode: "pending", from, to, clientCanAnswer: clients.length > 0 };
  }
  await writeLines(db, order, newLines);
  const data = { totalAmount: (to / 100).toFixed(2) };
  if (recomputeDue) data.dueAt = await dueAfter(db, order, newLines);
  await db.order.update({ where: { id: order.id }, data });
  await db.priceChange.create({ data: { ...record, status: "applied", decidedAt: new Date() } });
  await audit(db, { action: "order.price_changed", orderId: order.id, actorId: actor.id, from: order.status, to: order.status, details: { total_before: from / 100, total_after: to / 100, reason: record.reason }, ip });
  await notify(db, clients, order, "client.price_changed", `The price of ${order.orderCode} changed: ${usd(from)} → ${usd(to)}. Reason: ${record.reason}`, portalLink(order));
  return { mode: "applied", from, to };
}

/** Admin changes unit prices on the order page. prices: [{id (line id), unitPrice}] */
export async function changePrices({ orderId, prices, reason, actor, ip }) {
  if (!Array.isArray(prices) || !prices.length) throw new ValidationError({ prices: ["Nothing to change."] });
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId } });
    if (!order) throw new HttpError(404, "Order not found.");
    const lines = await currentLines(tx, orderId);
    const byId = new Map(lines.map((l) => [l.id, l]));
    for (const p of prices) {
      const line = byId.get(Number(p.id));
      if (!line) throw new ValidationError({ prices: ["One of the lines does not belong to this order. Reload the page."] });
      const value = String(p.unitPrice ?? "").trim();
      if (!/^\d{1,6}(\.\d{1,2})?$/.test(value)) throw new ValidationError({ prices: [`${line.serviceName}: enter a price like 1.25 (0 to 999999.99).`] });
      line.unitPrice = cents(value) / 100;
      line.lineTotal = (cents(value) * line.quantity) / 100;
    }
    return applyOrPropose(tx, { order, newLines: lines, reason, actor, ip });
  });
}

/** Answer the waiting proposal. who: "client" (accept/decline) or "admin" (record agreement / withdraw). */
export async function decideProposal({ orderId, action, note, actor, ip }) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId } });
    if (!order) throw new HttpError(404, "Order not found.");
    if (actor.role === "client" && order.clientId !== actor.clientId) throw new HttpError(404, "Order not found.");
    const change = await pendingChange(tx, orderId);
    if (!change) throw new WorkflowError("There is no price proposal waiting for this order.");
    const allowed = actor.role === "client" ? ["accept", "decline"] : actor.role === "admin" ? ["record", "withdraw"] : [];
    if (!allowed.includes(action)) throw new HttpError(403, "You do not have permission to do this.");
    const text = String(note || "").trim().slice(0, 500);
    if (action === "record" && text.length < config.minReasonLength) throw new ValidationError({ note: [`Write how the client agreed (for example "Agreed by email on 12 Dec"), at least ${config.minReasonLength} characters.`] });
    const from = cents(change.oldTotal);
    const to = cents(change.newTotal);
    const now = new Date();

    if (action === "accept" || action === "record") {
      if (FINAL_STATUSES.includes(order.status)) throw new WorkflowError(`Order ${order.orderCode} is already ${order.status}: the price stays ${usd(from)}.`);
      if (cents(order.totalAmount) !== from) throw new WorkflowError("The order changed after this proposal was made. The company will send a new one.");
      const lines = JSON.parse(change.newLines);
      await writeLines(tx, order, lines);
      await tx.order.update({ where: { id: order.id }, data: { totalAmount: (to / 100).toFixed(2), dueAt: await dueAfter(tx, order, lines) } });
    }
    const status = { accept: "accepted", record: "accepted", decline: "declined", withdraw: "withdrawn" }[action];
    const done = await tx.priceChange.updateMany({ where: { id: change.id, status: "pending" }, data: { status, decidedById: actor.id, decisionNote: text || null, decidedAt: now } });
    if (done.count !== 1) throw new WorkflowError("This proposal was just answered. Reload the page.");
    const auditAction = { accept: "order.price_accepted", record: "order.price_accepted", decline: "order.price_declined", withdraw: "order.price_withdrawn" }[action];
    await audit(tx, { action: auditAction, orderId: order.id, actorId: actor.id, from: order.status, to: order.status, details: { total_before: from / 100, total_after: to / 100, note: text || null, recorded_by_admin: action === "record" }, ip });

    const code = order.orderCode;
    if (action === "accept") await notify(tx, await adminIds(tx), order, "order.price_accepted", `The client accepted the new price for ${code}: ${usd(to)}`, staffLink(order));
    if (action === "decline") await notify(tx, await adminIds(tx), order, "order.price_declined", `The client declined the new price for ${code}. The price stays ${usd(from)}.${text ? ` Note: ${text}` : ""}`, staffLink(order));
    if (action === "record") await notify(tx, await clientUserIds(tx, order.clientId), order, "client.price_changed", `New price for ${code} recorded as agreed: ${usd(to)}`, portalLink(order));
    if (action === "withdraw") await notify(tx, await clientUserIds(tx, order.clientId), order, "client.price_changed", `The price proposal for ${code} was withdrawn. The price stays ${usd(from)}.`, portalLink(order));
    const messages = { accept: `You accepted the new price. Order total: ${usd(to)}.`, decline: `You declined the new price. The price stays ${usd(from)}.`, record: `The client's agreement was recorded. Order total: ${usd(to)}.`, withdraw: `The proposal was withdrawn. The price stays ${usd(from)}.` };
    return { message: messages[action] };
  });
}

/** Price changes for the order pages (staff and client). */
export async function priceHistory(orderId, { forClient = false } = {}) {
  const list = await prisma.priceChange.findMany({ where: { orderId }, orderBy: { id: "desc" }, include: { proposedBy: { select: { name: true } }, decidedBy: { select: { name: true, role: true } } } });
  return list.map((c) => ({
    id: c.id,
    status: c.status,
    oldTotal: Number(c.oldTotal),
    newTotal: Number(c.newTotal),
    oldLines: JSON.parse(c.oldLines),
    newLines: JSON.parse(c.newLines),
    reason: c.reason,
    by: forClient ? "The company" : c.proposedBy.name,
    decidedBy: c.decidedBy ? (forClient && c.decidedBy.role !== "client" ? "The company" : c.decidedBy.name) : null,
    recordedByAdmin: !!(c.decidedBy && c.decidedBy.role === "admin" && c.status === "accepted"),
    note: c.decisionNote,
    createdAt: c.createdAt,
    decidedAt: c.decidedAt,
  }));
}
