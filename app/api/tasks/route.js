// GET /api/tasks — the editor's work, grouped by what needs doing.
import { route } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { presentOrder, ORDER_INCLUDE } from "@/lib/present";

export const GET = route(async ({ user }) => {
  const list = await prisma.order.findMany({
    where: { assignedEditorId: user.id, status: { in: ["revision_required", "in_progress", "assigned", "in_qc"] } },
    orderBy: { dueAt: "asc" },
    include: ORDER_INCLUDE,
  });
  const now = new Date();
  const pick = (s) => list.filter((o) => o.status === s).map((o) => presentOrder(o, now));
  return { revision_required: pick("revision_required"), in_progress: pick("in_progress"), assigned: pick("assigned"), waiting: pick("in_qc") };
}, { access: ["editor"] });
