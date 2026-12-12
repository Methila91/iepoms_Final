// GET /api/notifications/summary — unread count + latest 8 (the bell; checked every few seconds).
import { route } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export const GET = route(async ({ user }) => {
  const [unread, latest] = await Promise.all([
    prisma.notification.count({ where: { userId: user.id, isRead: false } }),
    prisma.notification.findMany({ where: { userId: user.id }, orderBy: { id: "desc" }, take: 8 }),
  ]);
  return { userId: user.id, role: user.role, unread, latest: latest.map((n) => ({ id: Number(n.id), title: n.title, link: n.link, isRead: n.isRead, createdAt: n.createdAt })) };
});
