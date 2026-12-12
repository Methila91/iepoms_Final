// GET /api/public/services — active services grouped by category, for the public home page.
import { route } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { presentService } from "@/lib/present";
import { categories, newCategories } from "@/lib/siteContent";
import { pictureFor } from "@/lib/servicePicture";

export const GET = route(async () => {
  const list = await prisma.service.findMany({ where: { isActive: true }, orderBy: [{ category: "asc" }, { unitPrice: "asc" }] });
  const groups = {};
  for (const s of list) (groups[s.category] = groups[s.category] || []).push({ ...presentService(s), ...pictureFor(s) });
  return Object.entries(groups).map(([category, services]) => ({ category, description: categories[category] || null, isNew: newCategories.includes(category), services }));
}, { access: "guest" });
