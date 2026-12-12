// POST /api/portal/orders/{id}/review {rating: 1-5, comment} — the client rates a delivered order.
import { route, idParam } from "@/lib/api";
import { saveReview } from "@/lib/reviews";

export const POST = route(async ({ user, params, body, ip }) => {
  const { isNew } = await saveReview({ orderId: idParam(params.id), user, rating: body.rating, comment: body.comment, ip });
  return { message: isNew ? "Thank you for your review!" : "Your review was updated." };
}, { access: ["client"] });
