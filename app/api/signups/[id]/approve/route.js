// POST /api/signups/{id}/approve — the client can sign in from now on; its company becomes active.
import { route, idParam, ADMIN } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { HttpError } from "@/lib/errors";
import { audit } from "@/lib/audit";

export const POST = route(async ({ user, params, ip }) => {
  const id = idParam(params.id);
  const login = await prisma.user.findUnique({ where: { id }, include: { client: true } });
  if (!login || login.role !== "client") throw new HttpError(404, "Sign-up not found.");
  if (login.signupStatus === "approved") throw new HttpError(409, "This account is already approved.");
  const now = new Date();
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id }, data: { signupStatus: "approved", signupNote: null, isActive: true } });
    if (login.clientId) await tx.client.update({ where: { id: login.clientId }, data: { isActive: true } });
    await audit(tx, { action: "signup.approved", actorId: user.id, details: { name: login.name, company: login.client ? login.client.name : null }, entityType: "user", entityId: id, ip });
    await tx.notification.create({ data: { userId: id, type: "signup.approved", title: "Welcome! Your account was approved. You can now place orders.", link: "/portal", isRead: false, createdAt: now } });
  });
  return { message: `${login.name} (${login.client ? login.client.name : login.email}) can now sign in.` };
}, { access: ADMIN });
