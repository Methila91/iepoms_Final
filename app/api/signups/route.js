// GET /api/signups?status=pending|declined — client sign-ups for the Admin to approve (v5).
import { route, ADMIN } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export const GET = route(async ({ query }) => {
  const status = query.status === "declined" ? "declined" : "pending";
  const rows = await prisma.user.findMany({
    where: { role: "client", signupStatus: status },
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { client: { select: { id: true, name: true, email: true, phone: true, country: true } } },
  });
  const counts = {
    pending: await prisma.user.count({ where: { role: "client", signupStatus: "pending" } }),
    declined: await prisma.user.count({ where: { role: "client", signupStatus: "declined" } }),
  };
  return {
    status,
    counts,
    rows: rows.map((u) => ({ id: u.id, name: u.name, email: u.email, createdAt: u.createdAt, note: u.signupNote, client: u.client })),
  };
}, { access: ADMIN });
