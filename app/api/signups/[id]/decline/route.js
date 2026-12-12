// POST /api/signups/{id}/decline {reason} — refuse a sign-up. The person sees the reason when signing in.
import { route, idParam, ADMIN } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { config } from "@/lib/config";
import { HttpError, ValidationError } from "@/lib/errors";
import { audit } from "@/lib/audit";

export const POST = route(async ({ user, params, body, ip }) => {
  const id = idParam(params.id);
  const reason = String(body.reason ?? "").trim();
  if (reason.length < config.minReasonLength) throw new ValidationError({ reason: [`Please give a reason of at least ${config.minReasonLength} characters.`] });
  if (reason.length > 500) throw new ValidationError({ reason: ["The reason must not exceed 500 characters."] });
  const login = await prisma.user.findUnique({ where: { id }, include: { client: true } });
  if (!login || login.role !== "client") throw new HttpError(404, "Sign-up not found.");
  if (login.signupStatus !== "pending") throw new HttpError(409, "Only sign-ups that are waiting can be declined.");
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id }, data: { signupStatus: "declined", signupNote: reason, isActive: false } });
    await audit(tx, { action: "signup.declined", actorId: user.id, details: { name: login.name, company: login.client ? login.client.name : null, reason }, entityType: "user", entityId: id, ip });
  });
  return { message: `The sign-up of ${login.name} was declined.` };
}, { access: ADMIN });
