// GET /api/portal/orders/{id} — one of MY orders. Another company's order answers 404 (not 403),
// so clients cannot even find out which order numbers exist.
import { route, idParam, CLIENT } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { config } from "@/lib/config";
import { HttpError } from "@/lib/errors";
import { presentClientOrder, money } from "@/lib/present";
import { priceHistory } from "@/lib/prices";

const UPDATE_LABELS = {
  "order.created": "Order received", "order.assign": "Production started", "order.submit": "Quality check", "order.deliver": "Delivered",
  "order.client_revision": "You requested a revision", "order.cancel": "Order cancelled",
  "order.confirm": "Order confirmed by the company", "review.created": "You reviewed this order", "order.decline": "Order declined", "order.due_overridden": "Expected delivery time updated",
  "order.price_changed": "Price changed", "order.price_proposed": "New price proposed", "order.price_accepted": "New price accepted", "order.price_declined": "New price declined", "order.price_withdrawn": "Price proposal withdrawn",
};

export const GET = route(async ({ user, params }) => {
  const id = idParam(params.id);
  const order = await prisma.order.findUnique({ where: { id } });
  if (!order || order.clientId !== user.clientId) throw new HttpError(404, "Order not found.");
  const [items, files, revisions, deliveries, logs, review] = await Promise.all([
    prisma.orderItem.findMany({ where: { orderId: id }, include: { service: { select: { name: true } } }, orderBy: { id: "asc" } }),
    prisma.orderFile.findMany({ where: { orderId: id }, orderBy: { id: "asc" } }),
    prisma.revision.findMany({ where: { orderId: id }, orderBy: { roundNo: "asc" } }),
    prisma.delivery.findMany({ where: { orderId: id }, orderBy: { roundNo: "desc" }, take: 1 }),
    prisma.auditLog.findMany({ where: { orderId: id, action: { in: Object.keys(UPDATE_LABELS) } }, orderBy: { id: "asc" } }),
    prisma.review.findUnique({ where: { orderId: id } }),
  ]);
  const lastSource = revisions.length ? revisions[revisions.length - 1].source : null;
  const delivery = order.status === "delivered" && deliveries.length ? deliveries[0] : null;
  const fileView = (f) => ({ name: f.originalName, url: f.url, format: f.fileFormat });
  const updates = [];
  logs.forEach((l) => {
    const label = UPDATE_LABELS[l.action];
    if (!updates.length || updates[updates.length - 1].label !== label) updates.push({ label, at: l.createdAt });
  });
  const canRevise = order.status === "delivered" && order.deliveredAt && order.deliveredAt.getTime() >= Date.now() - config.clientRevisionDays * 86400000;
  return {
    order: presentClientOrder(order, lastSource),
    items: items.map((i) => ({ service: i.service.name, quantity: i.quantity, unitPrice: money(i.unitPrice), lineTotal: money(i.lineTotal), instructions: i.instructions })),
    sourceFiles: files.filter((f) => f.kind === "source").map(fileView),
    delivery: delivery ? { deliveredAt: delivery.deliveredAt, reference: delivery.deliveryReference, notes: delivery.notes } : null,
    deliveredFiles: delivery ? files.filter((f) => f.kind === "output" && f.roundNo === delivery.roundNo).map(fileView) : [],
    myRevisions: revisions.filter((r) => r.source === "client").map((r) => ({ requestedAt: r.requestedAt, reason: r.reason })),
    updates: updates.reverse(),
    canRevise: !!canRevise,
    review: review ? { rating: review.rating, comment: review.comment, updatedAt: review.updatedAt } : null,
    canReview: order.status === "delivered",
    canUpload: order.status === "new" && order.confirmation !== "declined", // client may add photos before work starts
    reviseDays: config.clientRevisionDays,
    priceChanges: await priceHistory(id, { forClient: true }),
  };
}, { access: CLIENT });
