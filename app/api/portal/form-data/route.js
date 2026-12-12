// GET /api/portal/form-data — services a client can order.
import { route, CLIENT } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { config } from "@/lib/config";
import { presentService } from "@/lib/present";

export const GET = route(async () => {
  const services = await prisma.service.findMany({ where: { isActive: true }, orderBy: [{ category: "asc" }, { name: "asc" }] });
  return { services: services.map(presentService), limits: { maxItems: config.maxItems, maxQuantity: config.maxQuantity, maxLinks: config.maxPortalLinks } };
}, { access: CLIENT });
