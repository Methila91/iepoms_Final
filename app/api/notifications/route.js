// GET /api/notifications?page — all of my notifications, newest first.
import { route } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export const GET = route(async ({ user, query }) => {
  const page = Math.max(1, Number(query.page) || 1);
  const size = 25;
  const where = { userId: user.id };
  const [total, unread, rows] = await Promise.all([
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { ...where, isRead: false } }),
    prisma.notification.findMany({ where, orderBy: { id: "desc" }, skip: (page - 1) * size, take: size }),
  ]);
  return { total, unread, page, pages: Math.max(1, Math.ceil(total / size)), rows: rows.map((n) => ({ ...n, id: Number(n.id) })) };
});
