// POST /api/services/{id}/toggle — make a service available / unavailable for new orders.
import { route, idParam, ADMIN } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { HttpError } from "@/lib/errors";
import { audit } from "@/lib/audit";

export const POST = route(async ({ user, params, ip }) => {
  const id = idParam(params.id);
  const s = await prisma.service.findUnique({ where: { id } });
  if (!s) throw new HttpError(404, "Service not found.");
  await prisma.service.update({ where: { id }, data: { isActive: !s.isActive } });
  await audit(prisma, { action: s.isActive ? "service.deactivated" : "service.activated", actorId: user.id, details: { name: s.name }, entityType: "service", entityId: id, ip });
  return { message: s.isActive ? `${s.name} is no longer offered for new orders.` : `${s.name} is offered again.` };
}, { access: ADMIN });
