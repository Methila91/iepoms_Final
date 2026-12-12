// GET /api/calendar?m=YYYY-MM — orders due in that month (Bangladesh time), for the deadline calendar.
import { route, STAFF } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { presentOrder, ORDER_INCLUDE } from "@/lib/present";
import { visibleOrdersWhere } from "@/lib/policy";

export const GET = route(async ({ user, query }) => {
  const nowDhaka = new Date(Date.now() + 6 * 3600000);
  let [y, m] = /^\d{4}-\d{2}$/.test(query.m || "") ? query.m.split("-").map(Number) : [nowDhaka.getUTCFullYear(), nowDhaka.getUTCMonth() + 1];
  if (m < 1 || m > 12) [y, m] = [nowDhaka.getUTCFullYear(), nowDhaka.getUTCMonth() + 1];
  const start = new Date(`${y}-${String(m).padStart(2, "0")}-01T00:00:00+06:00`);
  const end = new Date(`${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, "0")}-01T00:00:00+06:00`);
  const orders = await prisma.order.findMany({
    where: { AND: [visibleOrdersWhere(user), { status: { not: "cancelled" }, dueAt: { gte: start, lt: end } }] },
    orderBy: { dueAt: "asc" },
    include: ORDER_INCLUDE,
  });
  const now = new Date();
  return { year: y, month: m, orders: orders.map((o) => presentOrder(o, now)) };
}, { access: STAFF });
