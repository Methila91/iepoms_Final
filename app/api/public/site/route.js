// GET /api/public/site — what the public home page shows.
// Texts and pictures come from lib/siteContent.js (edit that file); the live numbers come from the database.
import { route } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { siteContent, gallery } from "@/lib/siteContent";
import { localOr } from "@/lib/localImage";
import { REVIEW_INCLUDE, publicReview, ratingSummary } from "@/lib/reviews";

const item = (g, i) => ({ id: i + 1, title: g.title, category: g.category, description: g.description || null, beforeUrl: localOr(g.before), afterUrl: localOr(g.after) });

export const GET = route(async () => {
  let stats = null;
  if (siteContent.showStats) {
    const [delivered, images, services, clients] = await Promise.all([
      prisma.order.count({ where: { status: "delivered" } }),
      prisma.orderItem.aggregate({ _sum: { quantity: true }, where: { order: { status: "delivered" } } }),
      prisma.service.count({ where: { isActive: true } }),
      prisma.client.count({ where: { isActive: true } }),
    ]);
    stats = { delivered, images: images._sum.quantity || 0, services, clients };
  }
  // Client reviews shown on the home page (only those the Admin did not hide)
  const [rating, latest] = await Promise.all([
    ratingSummary({ isPublished: true }),
    prisma.review.findMany({ where: { isPublished: true }, include: REVIEW_INCLUDE, orderBy: [{ rating: "desc" }, { id: "desc" }], take: 6 }),
  ]);
  const s = siteContent;
  return {
    settings: { ...s, heroBeforeUrl: localOr(s.heroBefore), heroAfterUrl: localOr(s.heroAfter) },
    featured: gallery.map(item).filter((g, i) => gallery[i].featured).slice(0, 6),
    stats,
    reviews: { ...rating, latest: latest.map(publicReview) },
  };
}, { access: "guest" });
