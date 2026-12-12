// GET /api/users/{id}, PUT /api/users/{id} {name, email, role, password?} — staff accounts only (Admin).
import { route, idParam, ADMIN } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { HttpError, ValidationError } from "@/lib/errors";
import { validate } from "@/lib/validate";
import { hashPassword, passwordProblem } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { presentUser } from "@/lib/present";
import { USER_RULES } from "@/lib/rules";

async function staffOr404(id) {
  const u = await prisma.user.findUnique({ where: { id } });
  if (!u || u.role === "client") throw new HttpError(404, "User not found.");
  return u;
}

export const GET = route(async ({ params }) => presentUser(await staffOr404(idParam(params.id))), { access: ADMIN });

export const PUT = route(async ({ user, params, body, ip }) => {
  const id = idParam(params.id);
  const old = await staffOr404(id);
  const d = validate(body, { ...USER_RULES, password: "nullable|confirmed:passwordConfirmation" });
  const email = d.email.toLowerCase();
  const clash = await prisma.user.findUnique({ where: { email } });
  if (clash && clash.id !== id) throw new ValidationError({ email: ["This email is already used by another account."] });
  if (old.role === "admin" && d.role !== "admin") {
    if (id === user.id) throw new ValidationError({ role: ["You cannot remove your own Admin role."] });
    const admins = await prisma.user.count({ where: { role: "admin", isActive: true } });
    if (admins <= 1) throw new ValidationError({ role: ["There must be at least one active Admin."] });
  }
  if (old.role === "editor" && d.role !== "editor") {
    const open = await prisma.order.count({ where: { assignedEditorId: id, status: { in: ["assigned", "in_progress", "revision_required"] } } });
    if (open > 0) throw new ValidationError({ role: [`This editor still has ${open} open order(s). Reassign them first.`] });
  }
  const data = { name: d.name, email, role: d.role };
  if (d.password) {
    const problem = passwordProblem(String(body.password));
    if (problem) throw new ValidationError({ password: [problem] });
    data.password = await hashPassword(String(body.password));
  }
  await prisma.user.update({ where: { id }, data });
  await audit(prisma, { action: "user.updated", actorId: user.id, details: { name: d.name, role: d.role, password_changed: !!d.password }, entityType: "user", entityId: id, ip });
  return { id, message: "User saved." };
}, { access: ADMIN });
