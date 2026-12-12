// POST /api/users/{id}/reset-link — Admin makes a one-time "choose a new password" link for a staff user or
// a client login, to send to that person (by email, WhatsApp…). The link is shown only now: only its hash is stored.
import { route, idParam, ADMIN } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { HttpError } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { createResetLink, siteOrigin, RESET_MINUTES } from "@/lib/passwordReset";

export const POST = route(async ({ req, user, params, ip }) => {
  const target = await prisma.user.findUnique({ where: { id: idParam(params.id) } });
  if (!target) throw new HttpError(404, "User not found.");
  if (!target.isActive || target.signupStatus !== "approved") throw new HttpError(409, `${target.name}'s account is switched off. Switch it on first.`);
  const link = await prisma.$transaction(async (tx) => {
    const made = await createResetLink(tx, { userId: target.id, createdById: user.id, ip, origin: siteOrigin(req) });
    await audit(tx, { action: "password.reset_link_created", actorId: user.id, details: { name: target.name, email: target.email }, entityType: "user", entityId: target.id, ip });
    return made;
  });
  return { name: target.name, email: target.email, url: link.url, expiresAt: link.expiresAt, minutes: RESET_MINUTES };
}, { access: ADMIN });
