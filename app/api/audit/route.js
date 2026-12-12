// GET /api/audit?action&actorId&orderCode&from&to&page — the append-only audit trail (Admin).
import { route, ADMIN } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { dayRange } from "@/lib/validate";
import { parseDetails } from "@/lib/present";

export const GET = route(async ({ query }) => {
  const [from, to] = dayRange(query.from, query.to);
  const where = {
    ...(query.action ? { action: String(query.action) } : {}),
    ...(Number(query.actorId) ? { actorId: Number(query.actorId) } : {}),
    ...(query.orderCode ? { order: { orderCode: { contains: String(query.orderCode).trim() } } } : {}),
    ...(from || to ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lt: to } : {}) } } : {}),
  };
  const page = Math.max(1, Number(query.page) || 1);
  const size = 40;
  const [total, rows, actions, users] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({ where, orderBy: { id: "desc" }, skip: (page - 1) * size, take: size, include: { actor: { select: { name: true } }, order: { select: { orderCode: true } } } }),
    prisma.auditLog.findMany({ distinct: ["action"], select: { action: true }, orderBy: { action: "asc" } }),
    prisma.user.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  return {
    total,
    page,
    pages: Math.max(1, Math.ceil(total / size)),
    rows: rows.map((l) => ({
      id: Number(l.id), action: l.action, actorName: l.actor ? l.actor.name : "System", orderId: l.orderId, orderCode: l.order ? l.order.orderCode : null,
      entityType: l.entityType, entityId: l.entityId, fromStatus: l.fromStatus, toStatus: l.toStatus, details: parseDetails(l.details), ipAddress: l.ipAddress, createdAt: l.createdAt,
    })),
    actions: actions.map((a) => a.action),
    users,
  };
}, { access: ADMIN });
