// POST /api/password/forgot {email} — "Forgot password" request (anyone).
// The answer is the same whether or not the email has an account, so nobody can find out which emails
// are registered. For an active account a one-time link is made (lib/passwordReset.js), the Admins are
// notified so they can send a reset link, and in development the link is printed in the terminal.
import { route } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { HttpError } from "@/lib/errors";
import { validate } from "@/lib/validate";
import { audit } from "@/lib/audit";
import { createResetLink, siteOrigin, RESET_MINUTES, RESET_REQUESTS_PER_HOUR } from "@/lib/passwordReset";

const ANSWER = "If this email belongs to an active account, your request has been received. The company will send you a link to choose a new password. The link works for " + RESET_MINUTES + " minutes.";

export const POST = route(async ({ req, user, body, ip }) => {
  if (user) throw new HttpError(409, "You are signed in. Use Change password in your account menu instead.");
  const data = validate(body, { email: "required|email|max:190" });
  const email = data.email.toLowerCase();

  const recent = await prisma.passwordReset.count({ where: { ipAddress: ip, createdById: null, createdAt: { gte: new Date(Date.now() - 3600000) } } });
  if (recent >= RESET_REQUESTS_PER_HOUR) throw new HttpError(429, "Too many reset requests from this network. Please try again in an hour.");

  const account = await prisma.user.findUnique({ where: { email } });
  if (!account || !account.isActive || account.signupStatus !== "approved") return { message: ANSWER };

  const link = await prisma.$transaction(async (tx) => {
    const made = await createResetLink(tx, { userId: account.id, ip, origin: siteOrigin(req) });
    await audit(tx, { action: "password.reset_requested", actorId: account.id, details: { email }, entityType: "user", entityId: account.id, ip });
    const admins = await tx.user.findMany({ where: { role: "admin", isActive: true, id: { not: account.id } }, select: { id: true } });
    const where = account.role === "client" ? `/clients/${account.clientId}` : "/users";
    if (admins.length) {
      await tx.notification.createMany({ data: admins.map((a) => ({ userId: a.id, type: "password.reset_requested", title: `${account.name} (${account.email}) forgot the password. Send a reset link.`.slice(0, 200), link: where, isRead: false, createdAt: new Date() })) });
    }
    return made;
  });
  if (process.env.NODE_ENV !== "production") {
    console.log(`\n[forgot password] Reset link for ${account.email} (valid ${RESET_MINUTES} min, development only):\n${link.url}\n`);
  }
  return { message: ANSWER };
}, { access: "guest" });
