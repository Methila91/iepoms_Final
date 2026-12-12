// POST /api/clients/{id}/logins/{userId}/password {password, passwordConfirmation} — Admin sets a new password.
import { route, idParam, ADMIN } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { HttpError, ValidationError } from "@/lib/errors";
import { validate } from "@/lib/validate";
import { hashPassword, passwordProblem } from "@/lib/auth";
import { audit } from "@/lib/audit";

export const POST = route(async ({ user, params, body, ip }) => {
  const login = await prisma.user.findUnique({ where: { id: idParam(params.userId) } });
  if (!login || login.role !== "client" || login.clientId !== idParam(params.id)) throw new HttpError(404, "Portal login not found.");
  validate(body, { password: "required|confirmed:passwordConfirmation" }, { password: "New password" });
  const problem = passwordProblem(String(body.password));
  if (problem) throw new ValidationError({ password: [problem] });
  await prisma.user.update({ where: { id: login.id }, data: { password: await hashPassword(String(body.password)) } });
  await audit(prisma, { action: "client_login.password_reset", actorId: user.id, entityType: "user", entityId: login.id, ip });
  return { message: `New password set for ${login.name}. Give it to them securely and ask them to change it.` };
}, { access: ADMIN });
