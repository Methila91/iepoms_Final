// "Forgot password": one-time links to choose a new password (server-side only).
//
// How it works:
// 1. A link is made in two ways:
//    - the user asks on /forgot-password → the Admins get a notification, and in development the link is
//      also printed in the terminal where "npm run dev" runs (there is no email server in this project);
//    - an Admin clicks "Reset link" on the Staff users page or on a client's page and sends the link to the
//      person (copy, or "Open in email").
// 2. The link is  <website>/reset-password?token=<64 random hex characters>.  Only the SHA-256 hash of the
//    token is stored in password_resets, so the database alone cannot be used to reset a password.
// 3. A link works for RESET_MINUTES, only once, and making a new link cancels the older ones of that user.
// 4. After the new password is saved, every existing sign-in of that user ends (lib/auth.js compares a
//    fingerprint of the password hash) and the failed-sign-in counter for that email is cleared.
import { createHash, randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
import { HttpError } from "@/lib/errors";

export const RESET_MINUTES = 30;
export const RESET_REQUESTS_PER_HOUR = 5; // per computer (IP address), against abuse

const hashToken = (token) => createHash("sha256").update(String(token)).digest("hex");

/** The website address the request came to, e.g. http://localhost:3000 */
export function siteOrigin(req) {
  const proto = (req.headers.get("x-forwarded-proto") || new URL(req.url).protocol.replace(":", "")).split(",")[0].trim();
  const host = (req.headers.get("x-forwarded-host") || req.headers.get("host") || new URL(req.url).host).split(",")[0].trim();
  return `${proto}://${host}`;
}

/** Make a new link for userId (db = prisma or a transaction). Older unused links of the user stop working. */
export async function createResetLink(db, { userId, createdById = null, ip = null, origin }) {
  const token = randomBytes(32).toString("hex");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + RESET_MINUTES * 60 * 1000);
  await db.passwordReset.updateMany({ where: { userId, usedAt: null }, data: { usedAt: now } });
  await db.passwordReset.create({ data: { userId, tokenHash: hashToken(token), createdById, ipAddress: ip, expiresAt, createdAt: now } });
  return { url: `${origin}/reset-password?token=${token}`, expiresAt };
}

/** The reset entry and its user for a token from a link, or an error the person can understand. */
export async function findValidReset(token) {
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) throw new HttpError(400, "This reset link is not valid. Please ask for a new one.");
  const reset = await prisma.passwordReset.findUnique({ where: { tokenHash: hashToken(token) }, include: { user: true } });
  if (!reset) throw new HttpError(400, "This reset link is not valid. Please ask for a new one.");
  if (reset.usedAt) throw new HttpError(410, "This reset link was already used or replaced by a newer one. Please ask for a new one.");
  if (reset.expiresAt.getTime() < Date.now()) throw new HttpError(410, `This reset link expired (links work for ${RESET_MINUTES} minutes). Please ask for a new one.`);
  if (!reset.user.isActive || reset.user.signupStatus !== "approved") throw new HttpError(403, "This account is switched off. Please contact the company.");
  return reset;
}

/** "sara@studio.com" → "sa***@studio.com" (shown on the reset page so the person sees which account it is). */
export function maskEmail(email) {
  const [name, domain] = String(email).split("@");
  return `${name.slice(0, 2)}***@${domain}`;
}
