// POST /api/users/{id}/toggle — switch a staff account on/off (signed out at once).
import { route, idParam, ADMIN } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { HttpError } from "@/lib/errors";
import { audit } from "@/lib/audit";

export const POST = route(async ({ user, params, ip }) => {
  const id = idParam(params.id);
  const u = await prisma.user.findUnique({ where: { id } });
  if (!u || u.role === "client") throw new HttpError(404, "User not found.");
  if (u.isActive) {
    if (id === user.id) throw new HttpError(409, "You cannot deactivate your own account.");
    if (u.role === "admin" && (await prisma.user.count({ where: { role: "admin", isActive: true } })) <= 1) throw new HttpError(409, "There must be at least one active Admin.");
    if (u.role === "editor") {
      const open = await prisma.order.count({ where: { assignedEditorId: id, status: { in: ["assigned", "in_progress", "revision_required"] } } });
      if (open > 0) throw new HttpError(409, `This editor still has ${open} open order(s). Reassign them first.`);
    }
  }
  await prisma.user.update({ where: { id }, data: { isActive: !u.isActive } });
  await audit(prisma, { action: u.isActive ? "user.deactivated" : "user.activated", actorId: user.id, details: { name: u.name }, entityType: "user", entityId: id, ip });
  return { message: u.isActive ? `${u.name} can no longer sign in.` : `${u.name} can sign in again.` };
}, { access: ADMIN });
