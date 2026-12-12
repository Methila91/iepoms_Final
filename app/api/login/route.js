// POST /api/login {email, password}
import { route } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { HttpError, ValidationError } from "@/lib/errors";
import { validate } from "@/lib/validate";
import { verifyPassword, startSession, publicUser, assertNotLocked, recordFailure, clearFailures } from "@/lib/auth";

export const POST = route(async ({ body, ip }) => {
  const data = validate(body, { email: "required|email|max:190", password: "required|max:200" });
  const email = data.email.toLowerCase();
  await assertNotLocked(email, ip); // 429 after 5 failures in a minute
  const user = await prisma.user.findUnique({ where: { email } });
  const passwordOk = user && (await verifyPassword(String(body.password), user.password));
  // Correct password but the sign-up is not approved (v5): say so clearly.
  if (passwordOk && user.signupStatus === "pending") throw new HttpError(403, "Your account is waiting for approval. You can sign in as soon as the company has checked it.");
  if (passwordOk && user.signupStatus === "declined") throw new HttpError(403, `Your sign-up was not approved${user.signupNote ? `: ${user.signupNote}` : "."} Please contact us.`);
  const ok = passwordOk && user.isActive;
  if (!ok) {
    await recordFailure(email, ip);
    // Same message for "no such user" and "wrong password", so nobody can find out which emails exist.
    throw new ValidationError({ email: ["The email or password is incorrect."] });
  }
  if (user.role === "client" && user.clientId) {
    const client = await prisma.client.findUnique({ where: { id: user.clientId } });
    if (!client || !client.isActive) throw new HttpError(403, "This client account is not active. Please contact us.");
  }
  await clearFailures(email, ip);
  await startSession(user);
  return { user: publicUser(user) };
}, { access: "guest" });
