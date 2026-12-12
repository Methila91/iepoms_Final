// Client reviews (v8): a client rates a delivered order with 1–5 stars and an optional comment.
// One review per order (the client can change it). Admin can hide a review from the public website.
import { prisma } from "@/lib/prisma";
import { ValidationError, HttpError } from "@/lib/errors";
import { audit } from "@/lib/audit";

/** What visitors see: first name + company, never the email. */
export function publicReview(r) {
  return {
    id: r.id,
    rating: r.rating,
    comment: r.comment,
    name: r.user ? r.user.name.split(" ")[0] : "Client",
    company: r.client ? r.client.name : null,
    service: r.order && r.order.items && r.order.items[0] ? r.order.items[0].service.name : null,
    createdAt: r.createdAt,
  };
}

export function adminReview(r) {
  return {
    ...publicReview(r),
    fullName: r.user ? r.user.name : null,
    orderId: r.orderId,
    orderCode: r.order ? r.order.orderCode : null,
    editor: r.order && r.order.editor ? r.order.editor.name : null,
    isPublished: r.isPublished,
    updatedAt: r.updatedAt,
  };
}

export const REVIEW_INCLUDE = {
  user: { select: { name: true } },
  client: { select: { name: true } },
  order: { select: { orderCode: true, editor: { select: { name: true } }, items: { take: 1, orderBy: { quantity: "desc" }, include: { service: { select: { name: true } } } } } },
};

/** Create or change the client's review of their delivered order. */
export async function saveReview({ orderId, user, rating, comment, ip }) {
  const stars = Number(rating);
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) throw new ValidationError({ rating: ["Please choose 1 to 5 stars."] });
  const text = String(comment ?? "").trim();
  if (text.length > 1000) throw new ValidationError({ comment: ["The comment must not exceed 1,000 characters."] });
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId } });
    if (!order || order.clientId !== user.clientId) throw new HttpError(404, "Order not found.");
    if (order.status !== "delivered") throw new HttpError(409, "You can rate an order after it has been delivered.");
    const existing = await tx.review.findUnique({ where: { orderId } });
    const now = new Date();
    const review = existing
      ? await tx.review.update({ where: { id: existing.id }, data: { rating: stars, comment: text || null, userId: user.id } })
      : await tx.review.create({ data: { orderId, clientId: order.clientId, userId: user.id, rating: stars, comment: text || null, isPublished: true, createdAt: now, updatedAt: now } });
    await audit(tx, { action: existing ? "review.updated" : "review.created", orderId, actorId: user.id, details: { rating: stars }, entityType: "review", entityId: review.id, ip });
    const admins = await tx.user.findMany({ where: { role: "admin", isActive: true }, select: { id: true } });
    if (admins.length) {
      await tx.notification.createMany({ data: admins.map((a) => ({ userId: a.id, orderId, type: "review", title: `${"★".repeat(stars)} ${existing ? "Updated review" : "New review"} for ${order.orderCode}`, link: `/orders/${orderId}`, isRead: false, createdAt: now })) });
    }
    return { review, isNew: !existing };
  });
}

/** Average rating and number of reviews (only published ones when publicOnly). */
export async function ratingSummary(where = {}) {
  const agg = await prisma.review.aggregate({ where, _avg: { rating: true }, _count: { _all: true } });
  return { average: agg._avg.rating ? Math.round(agg._avg.rating * 10) / 10 : null, count: agg._count._all };
}
