// GET /api/session — who is signed in (or null) + unread notifications. The frontend calls this first.
import { route } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { publicUser } from "@/lib/auth";

export const GET = route(async ({ user }) => {
  const unread = user ? await prisma.notification.count({ where: { userId: user.id, isRead: false } }) : 0;
  return { user: publicUser(user), unread };
}, { access: "guest" });
