// GET /api/board — Kanban columns. Each card lists only the moves THIS user may make.
import { route, STAFF } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { presentOrder, ORDER_INCLUDE, STATUS_LABELS } from "@/lib/present";
import { orderAbilities, visibleOrdersWhere } from "@/lib/policy";

const COLUMNS = ["new", "assigned", "in_progress", "in_qc", "revision_required", "approved", "delivered"];
// from>to : [workflow action, what the dialog asks for, ability needed]
const MOVES = {
  "new>assigned": ["assign", "editor", "assign"],
  "assigned>in_progress": ["start", null, "start"],
  "in_progress>in_qc": ["submit", null, "submit"],
  "in_qc>approved": ["approve", "comment", "review"],
  "in_qc>revision_required": ["reject", "reason", "review"],
  "revision_required>in_progress": ["resume", null, "resume"],
  "approved>delivered": ["deliver", "reference", "deliver"],
};

export const GET = route(async ({ user }) => {
  const weekAgo = new Date(Date.now() - 7 * 86400000);
  const orders = await prisma.order.findMany({
    where: { AND: [visibleOrdersWhere(user), { OR: [{ status: { in: COLUMNS.slice(0, 6) } }, { status: "delivered", deliveredAt: { gte: weekAgo } }] }] },
    orderBy: { dueAt: "asc" },
    include: ORDER_INCLUDE,
  });
  const now = new Date();
  const cards = await Promise.all(orders.map(async (o) => {
    const can = await orderAbilities(user, o);
    const moves = Object.entries(MOVES)
      .filter(([key, [, , ability]]) => key.startsWith(`${o.status}>`) && can[ability])
      .map(([key, [action, needs]]) => ({ to: key.split(">")[1], action, needs }));
    return { ...presentOrder(o, now), moves };
  }));
  const editors = user.role === "admin" ? await prisma.user.findMany({ where: { role: "editor", isActive: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }) : [];
  return { columns: COLUMNS.map((s) => ({ status: s, label: STATUS_LABELS[s], cards: cards.filter((c) => c.status === s) })), editors };
}, { access: STAFF });
