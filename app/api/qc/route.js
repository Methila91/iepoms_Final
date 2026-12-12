// GET /api/qc — orders waiting for review; "blocked" when this QC user edited the order before.
import { route } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { presentOrder, ORDER_INCLUDE } from "@/lib/present";

export const GET = route(async ({ user }) => {
  const list = await prisma.order.findMany({ where: { status: "in_qc" }, orderBy: { dueAt: "asc" }, include: { ...ORDER_INCLUDE, assignments: { select: { editorId: true } } } });
  const now = new Date();
  return list.map((o) => ({ ...presentOrder(o, now), blocked: o.assignments.some((a) => a.editorId === user.id) }));
}, { access: ["qc"] });
