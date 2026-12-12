// GET  /api/clients?q&status   — client companies with their order count (Admin)
// POST /api/clients {name, email, phone, country, timezone, notes}
import { route, created, ADMIN } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { validate } from "@/lib/validate";
import { audit } from "@/lib/audit";
import { CLIENT_RULES } from "@/lib/rules";

export const GET = route(async ({ query }) => {
  const q = String(query.q || "").trim();
  const where = {
    ...(q ? { OR: [{ name: { contains: q } }, { email: { contains: q } }, { country: { contains: q } }] } : {}),
    ...(query.status === "active" ? { isActive: true } : query.status === "inactive" ? { isActive: false } : {}),
  };
  const list = await prisma.client.findMany({ where, orderBy: { name: "asc" }, include: { _count: { select: { orders: true } } } });
  return list.map(({ _count, ...c }) => ({ ...c, orderCount: _count.orders }));
}, { access: ADMIN });

export const POST = route(async ({ user, body, ip }) => {
  const data = validate(body, CLIENT_RULES, { name: "Client name" });
  const client = await prisma.$transaction(async (tx) => {
    const now = new Date();
    const c = await tx.client.create({ data: { ...data, isActive: true, createdAt: now, updatedAt: now } });
    await audit(tx, { action: "client.created", actorId: user.id, details: { name: c.name }, entityType: "client", entityId: c.id, ip });
    return c;
  });
  return created({ id: client.id, message: `Client ${client.name} was added.` });
}, { access: ADMIN });
