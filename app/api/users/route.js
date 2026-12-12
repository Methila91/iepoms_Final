// GET  /api/users?q&role — staff accounts (Admin). Client logins are managed on each client's page.
// POST /api/users {name, email, role, password, passwordConfirmation}
import { route, created, ADMIN } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { ValidationError } from "@/lib/errors";
import { validate } from "@/lib/validate";
import { hashPassword, passwordProblem } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { presentUser } from "@/lib/present";
import { USER_RULES } from "@/lib/rules";

export const GET = route(async ({ query }) => {
  const q = String(query.q || "").trim();
  const roles = ["admin", "editor", "qc"];
  const list = await prisma.user.findMany({
    where: { role: roles.includes(query.role) ? query.role : { in: roles }, ...(q ? { OR: [{ name: { contains: q } }, { email: { contains: q } }] } : {}) },
    orderBy: [{ role: "asc" }, { name: "asc" }],
  });
  return list.map(presentUser);
}, { access: ADMIN });

export const POST = route(async ({ user, body, ip }) => {
  const d = validate(body, { ...USER_RULES, password: "required|confirmed:passwordConfirmation" });
  const problem = passwordProblem(String(body.password));
  if (problem) throw new ValidationError({ password: [problem] });
  const email = d.email.toLowerCase();
  if (await prisma.user.findUnique({ where: { email } })) throw new ValidationError({ email: ["This email is already used by another account."] });
  const hash = await hashPassword(String(body.password));
  const u = await prisma.$transaction(async (tx) => {
    const now = new Date();
    const nu = await tx.user.create({ data: { name: d.name, email, password: hash, role: d.role, isActive: true, createdAt: now, updatedAt: now } });
    await audit(tx, { action: "user.created", actorId: user.id, details: { name: nu.name, role: nu.role }, entityType: "user", entityId: nu.id, ip });
    return nu;
  });
  return created({ id: u.id, message: `User ${u.name} was created.` });
}, { access: ADMIN });
