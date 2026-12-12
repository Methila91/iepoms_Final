// POST /api/notifications/{id}/read — only your own notifications.
import { route, idParam } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export const POST = route(async ({ user, params }) => {
  await prisma.notification.updateMany({ where: { id: BigInt(idParam(params.id)), userId: user.id }, data: { isRead: true } });
  return { unread: await prisma.notification.count({ where: { userId: user.id, isRead: false } }) };
});
