// POST /api/notifications/read-all
import { route } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export const POST = route(async ({ user }) => {
  await prisma.notification.updateMany({ where: { userId: user.id, isRead: false }, data: { isRead: true } });
  return { unread: 0, message: "All notifications marked as read." };
});
