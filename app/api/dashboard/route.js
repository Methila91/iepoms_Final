// GET /api/dashboard — different numbers for Admin, Editor and QC.
import { route, STAFF } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { config } from "@/lib/config";
import { presentOrder, ORDER_INCLUDE, FINAL_STATUSES } from "@/lib/present";
import { onTimeRate, dailySeries } from "@/lib/reports";

const OPEN = { notIn: FINAL_STATUSES };

export const GET = route(async ({ user }) => {
  const now = new Date();
  const since = new Date(now.getTime() - config.dashboardDays * 86400000);

  if (user.role === "editor") {
    const mine = { assignedEditorId: user.id };
    const grouped = await prisma.order.groupBy({ by: ["status"], where: mine, _count: { _all: true } });
    const counts = Object.fromEntries(grouped.map((g) => [g.status, g._count._all]));
    const queue = await prisma.order.findMany({ where: { ...mine, status: { in: ["revision_required", "in_progress", "assigned"] } }, orderBy: { dueAt: "asc" }, include: ORDER_INCLUDE, take: 20 });
    return { role: "editor", counts, queue: queue.map((o) => presentOrder(o, now)) };
  }

  if (user.role === "qc") {
    const [queue, approved, rejected] = await Promise.all([
      prisma.order.findMany({ where: { status: "in_qc" }, orderBy: { dueAt: "asc" }, include: ORDER_INCLUDE, take: 20 }),
      prisma.qcReview.count({ where: { reviewerId: user.id, decision: "approved", reviewedAt: { gte: since } } }),
      prisma.qcReview.count({ where: { reviewerId: user.id, decision: "revision_required", reviewedAt: { gte: since } } }),
    ]);
    return { role: "qc", days: config.dashboardDays, counts: { queue: queue.length, approved, rejected }, queue: queue.map((o) => presentOrder(o, now)) };
  }

  // Admin
  const [grouped, overdue, overdueList, recent, editors, flagged, otdr, series] = await Promise.all([
    prisma.order.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.order.count({ where: { status: OPEN, dueAt: { lt: now } } }),
    prisma.order.findMany({ where: { status: OPEN, dueAt: { lt: now } }, orderBy: { dueAt: "asc" }, include: ORDER_INCLUDE, take: 6 }),
    prisma.order.findMany({ orderBy: { id: "desc" }, include: ORDER_INCLUDE, take: 8 }),
    prisma.user.findMany({ where: { role: "editor" }, orderBy: { name: "asc" }, select: { id: true, name: true, isActive: true } }),
    prisma.order.findMany({ where: { revisionCount: { gte: config.revisionFlagThreshold } }, orderBy: { revisionCount: "desc" }, include: ORDER_INCLUDE, take: 6 }),
    onTimeRate(since, now),
    dailySeries(14),
  ]);
  const counts = Object.fromEntries(["new", "assigned", "in_progress", "in_qc", "revision_required", "approved", "delivered", "cancelled"].map((s) => [s, 0]));
  grouped.forEach((g) => { counts[g.status] = g._count._all; });
  const workload = await Promise.all(editors.map(async (e) => {
    const [open, delivered, onTime] = await Promise.all([
      prisma.order.count({ where: { assignedEditorId: e.id, status: OPEN } }),
      prisma.order.count({ where: { assignedEditorId: e.id, status: "delivered", deliveredAt: { gte: since } } }),
      prisma.order.count({ where: { assignedEditorId: e.id, status: "delivered", deliveredAt: { gte: since }, isOnTime: true } }),
    ]);
    return { ...e, openOrders: open, delivered, onTime };
  }));
  const [awaiting, pendingSignups] = await Promise.all([
    prisma.order.count({ where: { status: "new", confirmation: "pending" } }),
    prisma.user.count({ where: { role: "client", signupStatus: "pending" } }),
  ]);
  return {
    role: "admin",
    days: config.dashboardDays,
    awaiting,
    pendingSignups,
    counts,
    overdue,
    otdr,
    series,
    overdueList: overdueList.map((o) => presentOrder(o, now)),
    recent: recent.map((o) => presentOrder(o, now)),
    editors: workload,
    flagged: flagged.map((o) => presentOrder(o, now)),
    threshold: config.revisionFlagThreshold,
  };
}, { access: STAFF });
