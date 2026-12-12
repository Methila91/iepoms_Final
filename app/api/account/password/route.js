// POST /api/account/password {currentPassword, password, passwordConfirmation}
import { route } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { ValidationError } from "@/lib/errors";
import { validate } from "@/lib/validate";
import { verifyPassword, hashPassword, passwordProblem, startSession } from "@/lib/auth";
import { audit } from "@/lib/audit";

export const POST = route(async ({ body, user, ip }) => {
  validate(body, { currentPassword: "required", password: "required|confirmed:passwordConfirmation" }, { password: "New password" });
  if (!(await verifyPassword(String(body.currentPassword), user.password))) {
    throw new ValidationError({ currentPassword: ["The current password is incorrect."] });
  }
  const problem = passwordProblem(String(body.password));
  if (problem) throw new ValidationError({ password: [problem] });
  const updated = await prisma.user.update({ where: { id: user.id }, data: { password: await hashPassword(String(body.password)) } });
  await audit(prisma, { action: "user.password_changed", actorId: user.id, entityType: "user", entityId: user.id, ip });
  await startSession(updated); // keep this browser signed in; other sessions end
  return { message: "Your password was changed." };
});
