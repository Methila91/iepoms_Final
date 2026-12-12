// POST /api/register — a new client company signs up. The account waits for admin approval (v5):
// it can sign in only after an Admin approves it on the Sign-ups page.
import { route, created } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { config } from "@/lib/config";
import { HttpError, ValidationError } from "@/lib/errors";
import { validate } from "@/lib/validate";
import { hashPassword, passwordProblem } from "@/lib/auth";
import { audit } from "@/lib/audit";

export const POST = route(async ({ body, ip, user }) => {
  if (user) throw new HttpError(409, "You are already signed in.");
  if (String(body.website || "") !== "") throw new HttpError(422, "Sign-up refused."); // hidden field bots fill in
  const data = validate(body, {
    company: "required|max:150",
    name: "required|max:120",
    email: "required|email|max:190",
    phone: "nullable|max:40",
    country: "nullable|max:80",
    password: "required|confirmed:passwordConfirmation",
  }, { company: "Company or studio name", name: "Your name" });
  const problem = passwordProblem(String(body.password));
  if (problem) throw new ValidationError({ password: [problem] });
  const email = data.email.toLowerCase();
  if (await prisma.user.findUnique({ where: { email } })) throw new ValidationError({ email: ["This email is already registered. Please sign in."] });

  // Limit sign-ups per computer per hour (spam protection).
  const recent = await prisma.auditLog.count({ where: { action: "client.registered", ipAddress: ip, createdAt: { gte: new Date(Date.now() - 3600000) } } });
  if (recent >= config.registrationsPerHour) throw new HttpError(429, "Too many sign-ups from this network. Please try again later.");

  const hash = await hashPassword(String(body.password));
  const newUser = await prisma.$transaction(async (tx) => {
    const now = new Date();
    // Both stay switched off until an Admin approves the sign-up.
    const client = await tx.client.create({ data: { name: data.company, email, phone: data.phone, country: data.country, isActive: false, createdAt: now, updatedAt: now } });
    const u = await tx.user.create({ data: { name: data.name, email, password: hash, role: "client", clientId: client.id, isActive: false, signupStatus: "pending", createdAt: now, updatedAt: now } });
    await audit(tx, { action: "client.registered", actorId: u.id, details: { company: data.company }, entityType: "client", entityId: client.id, ip });
    const admins = await tx.user.findMany({ where: { role: "admin", isActive: true }, select: { id: true } });
    if (admins.length) {
      await tx.notification.createMany({ data: admins.map((a) => ({ userId: a.id, type: "signup.new", title: `New sign-up waiting for approval: ${data.company}`.slice(0, 200), link: "/signups", isRead: false, createdAt: now })) });
    }
    return u;
  });
  return created({ id: newUser.id, message: "Thank you! Your account was created and is waiting for approval. You can sign in once the company has approved it." });
}, { access: "guest" });
