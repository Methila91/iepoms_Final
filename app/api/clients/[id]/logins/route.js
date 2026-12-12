// POST /api/clients/{id}/logins {name, email, password, passwordConfirmation} — add a portal login (Admin).
import { route, idParam, created, ADMIN } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { HttpError, ValidationError } from "@/lib/errors";
import { validate } from "@/lib/validate";
import { hashPassword, passwordProblem } from "@/lib/auth";
import { audit } from "@/lib/audit";

export const POST = route(async ({ user, params, body, ip }) => {
  const id = idParam(params.id);
  const client = await prisma.client.findUnique({ where: { id } });
  if (!client) throw new HttpError(404, "Client not found.");
  if (!client.isActive) throw new HttpError(409, "Activate the client company before adding a login.");
  const data = validate(body, { name: "required|max:120", email: "required|email|max:190", password: "required|confirmed:passwordConfirmation" });
  const problem = passwordProblem(String(body.password));
  if (problem) throw new ValidationError({ password: [problem] });
  const email = data.email.toLowerCase();
  if (await prisma.user.findUnique({ where: { email } })) throw new ValidationError({ email: ["This email is already used by another account."] });
  const hash = await hashPassword(String(body.password));
  const u = await prisma.$transaction(async (tx) => {
    const now = new Date();
    const created_ = await tx.user.create({ data: { name: data.name, email, password: hash, role: "client", clientId: id, isActive: true, createdAt: now, updatedAt: now } });
    await audit(tx, { action: "client_login.created", actorId: user.id, details: { client_id: id, name: data.name, email }, entityType: "user", entityId: created_.id, ip });
    return created_;
  });
  return created({ id: u.id, message: `Portal login created for ${u.name}.` });
}, { access: ADMIN });
