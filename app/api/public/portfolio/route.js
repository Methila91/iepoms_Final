// GET /api/public/portfolio?category= — the "Our Work" gallery from lib/siteContent.js (edit that file).
import { route } from "@/lib/api";
import { siteContent, gallery } from "@/lib/siteContent";
import { localOr } from "@/lib/localImage";

export const GET = route(async ({ query }) => {
  const category = String(query.category || "");
  const items = gallery.map((g, i) => ({ id: i + 1, title: g.title, category: g.category, description: g.description || null, beforeUrl: localOr(g.before), afterUrl: localOr(g.after) }));
  const counts = {};
  items.forEach((g) => { counts[g.category] = (counts[g.category] || 0) + 1; });
  return {
    intro: siteContent.portfolioIntro,
    categories: Object.entries(counts).sort().map(([name, count]) => ({ name, count })),
    items: category ? items.filter((g) => g.category === category) : items,
  };
}, { access: "guest" });
