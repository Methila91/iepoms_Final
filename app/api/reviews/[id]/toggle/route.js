// POST /api/reviews/{id}/toggle — show or hide a review on the public website (Admin).
import { route, idParam, ADMIN } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { HttpError } from "@/lib/errors";
import { audit } from "@/lib/audit";

export const POST = route(async ({ user, params, ip }) => {
  const review = await prisma.review.findUnique({ where: { id: idParam(params.id) } });
  if (!review) throw new HttpError(404, "Review not found.");
  const isPublished = !review.isPublished;
  await prisma.$transaction(async (tx) => {
    await tx.review.update({ where: { id: review.id }, data: { isPublished } });
    await audit(tx, { action: isPublished ? "review.published" : "review.hidden", orderId: review.orderId, actorId: user.id, entityType: "review", entityId: review.id, ip });
  });
  return { isPublished, message: isPublished ? "The review is shown on the website again." : "The review is hidden from the website." };
}, { access: ADMIN });
