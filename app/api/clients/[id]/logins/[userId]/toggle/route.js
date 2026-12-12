// POST /api/clients/{id}/logins/{userId}/toggle — switch one portal login on/off (signed out at once).
import { route, idParam, ADMIN } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { HttpError } from "@/lib/errors";
import { audit } from "@/lib/audit";

export const POST = route(async ({ user, params, ip }) => {
  const clientId = idParam(params.id);
  const login = await prisma.user.findUnique({ where: { id: idParam(params.userId) } });
  if (!login || login.role !== "client" || login.clientId !== clientId) throw new HttpError(404, "Portal login not found.");
  const active = !login.isActive;
  if (active && login.signupStatus !== "approved") throw new HttpError(409, "This sign-up has not been approved. Use the Sign-ups page.");
  if (active) {
    const client = await prisma.client.findUnique({ where: { id: clientId } });
    if (!client.isActive) throw new HttpError(409, "Activate the client company first.");
  }
  await prisma.user.update({ where: { id: login.id }, data: { isActive: active } });
  await audit(prisma, { action: active ? "client_login.activated" : "client_login.deactivated", actorId: user.id, entityType: "user", entityId: login.id, ip });
  return { message: active ? `${login.name} can sign in again.` : `${login.name} can no longer sign in.` };
}, { access: ADMIN });
