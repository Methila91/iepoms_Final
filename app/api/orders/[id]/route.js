// GET /api/orders/{id} — everything the order page shows, plus which buttons this user may use.
// PUT /api/orders/{id} — edit a New order (Admin). A higher total on a confirmed order becomes a price proposal (lib/prices.js).
// DELETE /api/orders/{id} — remove the order completely (Admin).
import { route, idParam, STAFF, ADMIN } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { HttpError } from "@/lib/errors";
import { validate, rows, localToUtc } from "@/lib/validate";
import { updateOrder, deleteOrder, ORDER_RULES, ORDER_LABELS } from "@/lib/orders";
import { presentOrder, ORDER_INCLUDE, money, parseDetails } from "@/lib/present";
import { orderAbilities } from "@/lib/policy";
import { priceHistory } from "@/lib/prices";

export const GET = route(async ({ user, params }) => {
  const id = idParam(params.id);
  const order = await prisma.order.findUnique({ where: { id }, include: ORDER_INCLUDE });
  if (!order) throw new HttpError(404, "Order not found.");
  const can = await orderAbilities(user, order);
  if (!can.view) throw new HttpError(403, "You do not have permission to open this order.");

  const [items, assignments, revisions, reviews, files, deliveries, logs, editors] = await Promise.all([
    prisma.orderItem.findMany({ where: { orderId: id }, include: { service: { select: { name: true, turnaroundHours: true } } }, orderBy: { id: "asc" } }),
    prisma.assignment.findMany({ where: { orderId: id }, include: { editor: { select: { name: true } }, assignedBy: { select: { name: true } } }, orderBy: { id: "asc" } }),
    prisma.revision.findMany({ where: { orderId: id }, include: { requestedBy: { select: { name: true } } }, orderBy: { roundNo: "asc" } }),
    prisma.qcReview.findMany({ where: { orderId: id }, include: { reviewer: { select: { name: true } } }, orderBy: { roundNo: "asc" } }),
    prisma.orderFile.findMany({ where: { orderId: id }, include: { addedBy: { select: { name: true } } }, orderBy: [{ roundNo: "asc" }, { id: "asc" }] }),
    prisma.delivery.findMany({ where: { orderId: id }, include: { deliveredBy: { select: { name: true } } }, orderBy: { roundNo: "asc" } }),
    prisma.auditLog.findMany({ where: { orderId: id }, include: { actor: { select: { name: true } } }, orderBy: { id: "desc" } }),
    user.role === "admin" ? prisma.user.findMany({ where: { role: "editor", isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }) : [],
  ]);

  const priceChanges = await priceHistory(id);
  const review = await prisma.review.findUnique({ where: { orderId: id }, include: { user: { select: { name: true } } } });
  return {
    order: presentOrder(order),
    can,
    items: items.map((i) => ({ id: i.id, serviceId: i.serviceId, serviceName: i.service.name, turnaroundHours: i.service.turnaroundHours, quantity: i.quantity, unitPrice: money(i.unitPrice), lineTotal: money(i.lineTotal), instructions: i.instructions })),
    assignments: assignments.map((a) => ({ id: a.id, editorName: a.editor.name, assignedByName: a.assignedBy.name, assignedAt: a.assignedAt, endedAt: a.endedAt })),
    revisions: revisions.map((r) => ({ roundNo: r.roundNo, source: r.source, reason: r.reason, requestedByName: r.requestedBy.name, requestedAt: r.requestedAt })),
    reviews: reviews.map((r) => ({ roundNo: r.roundNo, decision: r.decision, comments: r.comments, reviewerName: r.reviewer.name, reviewedAt: r.reviewedAt })),
    files: files.map((f) => ({ id: f.id, roundNo: f.roundNo, kind: f.kind, url: f.url, originalName: f.originalName, fileFormat: f.fileFormat, sizeBytes: f.sizeBytes === null ? null : Number(f.sizeBytes), addedByName: f.addedBy.name, createdAt: f.createdAt })),
    deliveries: deliveries.map((d) => ({ roundNo: d.roundNo, reference: d.deliveryReference, notes: d.notes, deliveredByName: d.deliveredBy.name, deliveredAt: d.deliveredAt })),
    timeline: logs.map((l) => ({ id: Number(l.id), action: l.action, actorName: l.actor ? l.actor.name : "System", details: parseDetails(l.details), createdAt: l.createdAt })),
    editors,
    priceChanges,
    review: review ? { id: review.id, rating: review.rating, comment: review.comment, by: review.user.name, isPublished: review.isPublished, updatedAt: review.updatedAt } : null,
  };
}, { access: STAFF });

export const PUT = route(async ({ user, params, body, ip }) => {
  const id = idParam(params.id);
  const data = validate(body, ORDER_RULES, ORDER_LABELS);
  const items = rows(body.items, "items");
  const order = await updateOrder({ orderId: id, data, items, actor: user, receivedAt: localToUtc(data.receivedAt), priceReason: body.priceReason, ip });
  const extra = order.priceMode === "pending"
    ? (order.clientCanAnswer ? " The higher total was sent to the client as a proposal; the old price stays until they accept." : " The higher total waits as a proposal: this client has no portal login, so record their agreement on the order page.")
    : order.priceMode === "applied" ? " The new total was saved and the client was notified." : "";
  return { id: order.id, priceMode: order.priceMode, message: `Order ${order.orderCode} was updated.${extra}` };
}, { access: ADMIN });

export const DELETE = route(async ({ user, params, ip }) => {
  const code = await deleteOrder({ orderId: idParam(params.id), actor: user, ip });
  return { message: `Order ${code} was removed.` };
}, { access: ADMIN });
