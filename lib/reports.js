// Report calculations (on-time delivery rate, period summary, per-editor and per-service figures).
import { prisma } from "@/lib/prisma";
import { FINAL_STATUSES } from "@/lib/present";

/**
 * On-time delivery rate for orders DELIVERED in [from, to):
 * delivered on or before their due time ÷ all delivered × 100. Cancelled and undelivered orders are excluded.
 */
export async function onTimeRate(from, to) {
  const where = { status: "delivered", deliveredAt: { gte: from, lt: to } };
  const [delivered, onTime] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.count({ where: { ...where, isOnTime: true } }),
  ]);
  return { delivered, onTime, late: delivered - onTime, rate: delivered ? Math.round((onTime / delivered) * 1000) / 10 : null };
}

/** Orders received and delivered per day for the last N days (Bangladesh days), for the dashboard chart. */
export async function dailySeries(days) {
  const dayKey = (d) => new Date(d.getTime() + 6 * 3600000).toISOString().slice(0, 10);
  const today = dayKey(new Date());
  const start = new Date(new Date(`${today}T00:00:00+06:00`).getTime() - (days - 1) * 86400000);
  const [received, delivered] = await Promise.all([
    prisma.order.findMany({ where: { receivedAt: { gte: start } }, select: { receivedAt: true } }),
    prisma.order.findMany({ where: { deliveredAt: { gte: start } }, select: { deliveredAt: true } }),
  ]);
  const series = [];
  for (let i = 0; i < days; i++) {
    const key = dayKey(new Date(start.getTime() + i * 86400000 + 3600000));
    series.push({ day: key.slice(5), received: 0, delivered: 0, key });
  }
  const index = Object.fromEntries(series.map((s, i) => [s.key, i]));
  received.forEach((o) => { const i = index[dayKey(o.receivedAt)]; if (i !== undefined) series[i].received++; });
  delivered.forEach((o) => { const i = index[dayKey(o.deliveredAt)]; if (i !== undefined) series[i].delivered++; });
  return series.map(({ key, ...rest }) => rest);
}

/** Everything the Reports page shows for one period. */
export async function periodReport(from, to) {
  const received = { receivedAt: { gte: from, lt: to }, status: { not: "cancelled" } };
  const [otdr, receivedCount, items, cancelled, deliveredValue, firstReviews, firstPass, revisions, decisions, overdue, grouped, editors, services] = await Promise.all([
    onTimeRate(from, to),
    prisma.order.count({ where: received }),
    prisma.orderItem.aggregate({ where: { order: received }, _sum: { quantity: true } }),
    prisma.auditLog.count({ where: { action: "order.cancel", createdAt: { gte: from, lt: to } } }),
    prisma.order.aggregate({ where: { status: "delivered", deliveredAt: { gte: from, lt: to } }, _sum: { totalAmount: true } }),
    prisma.qcReview.count({ where: { roundNo: 1, reviewedAt: { gte: from, lt: to } } }),
    prisma.qcReview.count({ where: { roundNo: 1, decision: "approved", reviewedAt: { gte: from, lt: to } } }),
    prisma.revision.count({ where: { requestedAt: { gte: from, lt: to } } }),
    prisma.qcReview.count({ where: { reviewedAt: { gte: from, lt: to } } }),
    prisma.order.count({ where: { status: { notIn: FINAL_STATUSES }, dueAt: { lt: new Date() } } }),
    prisma.order.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.user.findMany({ where: { role: "editor" }, select: { id: true, name: true, isActive: true }, orderBy: { name: "asc" } }),
    prisma.service.findMany({ select: { id: true, name: true, category: true }, orderBy: { name: "asc" } }),
  ]);

  const editorRows = await Promise.all(editors.map(async (e) => {
    const deliveredWhere = { assignedEditorId: e.id, status: "delivered", deliveredAt: { gte: from, lt: to } };
    const [open, delivered, onTime, rev] = await Promise.all([
      prisma.order.count({ where: { assignedEditorId: e.id, status: { notIn: FINAL_STATUSES } } }),
      prisma.order.count({ where: deliveredWhere }),
      prisma.order.count({ where: { ...deliveredWhere, isOnTime: true } }),
      prisma.order.aggregate({ where: deliveredWhere, _sum: { revisionCount: true } }),
    ]);
    const stars = await prisma.review.aggregate({ where: { order: { assignedEditorId: e.id }, createdAt: { gte: from, lt: to } }, _avg: { rating: true }, _count: { _all: true } });
    return { ...e, openOrders: open, delivered, onTime, revisions: rev._sum.revisionCount || 0, rating: stars._avg.rating ? Math.round(stars._avg.rating * 10) / 10 : null, ratings: stars._count._all };
  }));

  const serviceRows = (await Promise.all(services.map(async (s) => {
    const agg = await prisma.orderItem.aggregate({ where: { serviceId: s.id, order: received }, _sum: { quantity: true, lineTotal: true }, _count: { _all: true } });
    return { ...s, lines: agg._count._all, images: agg._sum.quantity || 0, value: Number(agg._sum.lineTotal || 0) };
  }))).filter((s) => s.lines > 0).sort((a, b) => b.images - a.images);

  return {
    otdr,
    summary: {
      received: receivedCount,
      images: items._sum.quantity || 0,
      cancelled,
      deliveredValue: Number(deliveredValue._sum.totalAmount || 0),
      firstReviews,
      firstPass,
      revisions,
      qcDecisions: decisions,
    },
    overdue,
    reviews: await (async () => {
      const r = await prisma.review.aggregate({ where: { createdAt: { gte: from, lt: to } }, _avg: { rating: true }, _count: { _all: true } });
      return { average: r._avg.rating ? Math.round(r._avg.rating * 10) / 10 : null, count: r._count._all };
    })(),
    status: Object.fromEntries(grouped.map((g) => [g.status, g._count._all])),
    editors: editorRows,
    services: serviceRows,
  };
}
