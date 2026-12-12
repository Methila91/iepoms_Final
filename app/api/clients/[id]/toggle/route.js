// POST /api/clients/{id}/toggle — switch a client company on/off (its portal logins follow).
import { route, idParam, ADMIN } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { HttpError } from "@/lib/errors";
import { audit } from "@/lib/audit";

export const POST = route(async ({ user, params, ip }) => {
  const id = idParam(params.id);
  const client = await prisma.client.findUnique({ where: { id } });
  if (!client) throw new HttpError(404, "Client not found.");
  const active = !client.isActive;
  await prisma.$transaction(async (tx) => {
    await tx.client.update({ where: { id }, data: { isActive: active } });
    // Logins whose sign-up is still waiting (or was declined) stay switched off.
    await tx.user.updateMany({ where: { clientId: id, role: "client", ...(active ? { signupStatus: "approved" } : {}) }, data: { isActive: active } });
    await audit(tx, { action: active ? "client.activated" : "client.deactivated", actorId: user.id, details: { name: client.name }, entityType: "client", entityId: id, ip });
  });
  return { message: active ? `${client.name} is active again.` : `${client.name} was deactivated. Its portal logins are switched off.` };
}, { access: ADMIN });
