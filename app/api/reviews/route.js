// GET /api/reviews?rating= — all client reviews (Admin), newest first, with the average rating.
import { route, ADMIN } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { REVIEW_INCLUDE, adminReview, ratingSummary } from "@/lib/reviews";

export const GET = route(async ({ query }) => {
  const rating = Number(query.rating);
  const where = rating >= 1 && rating <= 5 ? { rating } : {};
  const [rows, all, published, perStar] = await Promise.all([
    prisma.review.findMany({ where, include: REVIEW_INCLUDE, orderBy: { id: "desc" }, take: 300 }),
    ratingSummary(),
    ratingSummary({ isPublished: true }),
    prisma.review.groupBy({ by: ["rating"], _count: { _all: true } }),
  ]);
  return { summary: all, published, stars: Object.fromEntries(perStar.map((g) => [g.rating, g._count._all])), rows: rows.map(adminReview) };
}, { access: ADMIN });
