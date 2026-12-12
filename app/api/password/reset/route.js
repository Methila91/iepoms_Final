// GET  /api/password/reset?token=…  — is this reset link valid? (anyone) → { name, email (partly hidden) }
// POST /api/password/reset {token, password, passwordConfirmation} — save the new password (anyone with a valid link)
import { route } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { ValidationError } from "@/lib/errors";
import { validate } from "@/lib/validate";
import { hashPassword, passwordProblem } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { findValidReset, maskEmail } from "@/lib/passwordReset";

export const GET = route(async ({ query }) => {
  const reset = await findValidReset(query.token);
  return { name: reset.user.name.split(" ")[0], email: maskEmail(reset.user.email), expiresAt: reset.expiresAt };
}, { access: "guest" });

export const POST = route(async ({ body, ip }) => {
  const reset = await findValidReset(body.token);
  validate(body, { password: "required|confirmed:passwordConfirmation" }, { password: "New password" });
  const problem = passwordProblem(String(body.password));
  if (problem) throw new ValidationError({ password: [problem] });
  const hash = await hashPassword(String(body.password));
  const now = new Date();
  await prisma.$transaction(async (tx) => {
    // Mark it used first, only if nobody used it in the meantime (the same link cannot work twice).
    const done = await tx.passwordReset.updateMany({ where: { id: reset.id, usedAt: null }, data: { usedAt: now } });
    if (done.count !== 1) throw new ValidationError({ password: ["This reset link was just used. Please ask for a new one."] });
    await tx.passwordReset.updateMany({ where: { userId: reset.userId, usedAt: null }, data: { usedAt: now } });
    await tx.user.update({ where: { id: reset.userId }, data: { password: hash } }); // ends all sign-ins of this user
    await tx.loginAttempt.deleteMany({ where: { email: reset.user.email } });
    await audit(tx, { action: "password.reset", actorId: reset.userId, details: { link_made_by: reset.createdById ? "admin" : "user" }, entityType: "user", entityId: reset.userId, ip });
  });
  return { message: "Your new password is saved. Please sign in with it." };
}, { access: "guest" });
