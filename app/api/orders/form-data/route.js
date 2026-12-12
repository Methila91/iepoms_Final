// GET /api/orders/form-data — lists the order form and filters need (clients, services, editors).
import { route, STAFF } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { config } from "@/lib/config";
import { presentService } from "@/lib/present";

export const GET = route(async () => {
  const [clients, services, editors] = await Promise.all([
    prisma.client.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, country: true, isActive: true } }),
    prisma.service.findMany({ where: { isActive: true }, orderBy: [{ category: "asc" }, { name: "asc" }] }),
    prisma.user.findMany({ where: { role: "editor", isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  return {
    clients: clients.filter((c) => c.isActive),
    allClients: clients,
    services: services.map(presentService),
    editors,
    limits: { maxItems: config.maxItems, maxQuantity: config.maxQuantity },
  };
}, { access: STAFF });
