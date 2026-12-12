// Sign-in, passwords and the session cookie (server-side only).
//
// How it works:
// - Passwords are stored as bcrypt hashes in users.password. The demo data uses "$2y$" hashes,
//   bcryptjs writes "$2b$": the same algorithm, only the label differs.
// - After sign-in the browser gets an HttpOnly cookie "iepoms_session" holding
//   {user id, password fingerprint, last activity time} plus an HMAC signature made with
//   SESSION_SECRET. Without the secret nobody can create or change a valid cookie.
// - The session ends after SESSION_IDLE_MINUTES without activity, or at once when the user's
//   password changes or the account is switched off.
import { createHash, createHmac, timingSafeEqual } from "crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { config } from "@/lib/config";
import { HttpError } from "@/lib/errors";

export const COOKIE_NAME = "iepoms_session";

/* ------------------------------------------------------------------ passwords */

export async function hashPassword(plain) {
  return bcrypt.hash(plain, 10);
}

export async function verifyPassword(plain, hash) {
  if (!hash) return false;
  // "$2y$" (demo data) and "$2b$" (bcryptjs) are the same algorithm, only the label differs.
  return bcrypt.compare(plain, String(hash).replace(/^\$2y\$/, "$2b$"));
}

/** Password rule: at least 8 characters with letters and numbers. */
export function passwordProblem(plain) {
  if (typeof plain !== "string" || plain.length < 8) return "The password must be at least 8 characters.";
  if (!/[A-Za-z]/.test(plain) || !/\d/.test(plain)) return "The password must contain letters and numbers.";
  if (plain.length > 72) return "The password must not exceed 72 characters.";
  return null;
}

/* ------------------------------------------------------------------ session cookie */

function secret() {
  if (!config.sessionSecret || config.sessionSecret.length < 16) {
    throw new HttpError(500, "SESSION_SECRET is missing or too short in the .env file.");
  }
  return config.sessionSecret;
}

const fingerprint = (passwordHash) => createHash("sha256").update(String(passwordHash)).digest("hex").slice(0, 16);

function sign(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = createHmac("sha256", secret()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

function unsign(token) {
  if (!token || !token.includes(".")) return null;
  const [body, sig] = token.split(".");
  const expected = createHmac("sha256", secret()).update(body).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    return JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

function cookieOptions() {
  return {
    httpOnly: true, // JavaScript in the page cannot read it
    sameSite: "lax", // not sent with requests started by other websites (CSRF protection)
    secure: config.cookieSecure, // only over https when COOKIE_SECURE=true
    path: "/",
    maxAge: 60 * 60 * 12, // the browser forgets it after 12 h; idle timeout is checked below
  };
}

export async function startSession(user) {
  const store = await cookies();
  store.set(COOKIE_NAME, sign({ uid: user.id, pv: fingerprint(user.password), last: Date.now() }), cookieOptions());
}

export async function endSession() {
  const store = await cookies();
  store.set(COOKIE_NAME, "", { ...cookieOptions(), maxAge: 0 });
}

/**
 * The signed-in user, or null. Ends the session when it is idle, the password changed,
 * or the account was switched off. background=true (automatic live checks) does not
 * count as activity, so an idle session still ends.
 */
export async function currentUser({ background = false } = {}) {
  const store = await cookies();
  const data = unsign(store.get(COOKIE_NAME)?.value);
  if (!data || !data.uid) return null;

  const idleMs = config.sessionIdleMinutes * 60 * 1000;
  if (Date.now() - Number(data.last || 0) > idleMs) {
    await endSession();
    return { expired: true };
  }
  const user = await prisma.user.findUnique({ where: { id: Number(data.uid) } });
  if (!user || !user.isActive || fingerprint(user.password) !== data.pv) {
    await endSession();
    return null;
  }
  if (!background && Date.now() - Number(data.last) > 60 * 1000) {
    store.set(COOKIE_NAME, sign({ ...data, last: Date.now() }), cookieOptions());
  }
  return user;
}

/* ------------------------------------------------------------------ sign-in throttling */

/** Refuse when the same email + computer failed 5 times within a minute. */
export async function assertNotLocked(email, ip) {
  const since = new Date(Date.now() - config.loginLockoutSeconds * 1000);
  const failures = await prisma.loginAttempt.count({ where: { email, ipAddress: ip, attemptedAt: { gte: since } } });
  if (failures >= config.loginMaxAttempts) {
    throw new HttpError(429, `Too many sign-in attempts. Please wait ${config.loginLockoutSeconds} seconds and try again.`);
  }
}

export async function recordFailure(email, ip) {
  await prisma.loginAttempt.create({ data: { email, ipAddress: ip, attemptedAt: new Date() } });
  // Housekeeping: attempts older than a day are no longer needed.
  await prisma.loginAttempt.deleteMany({ where: { attemptedAt: { lt: new Date(Date.now() - 86400000) } } });
}

export async function clearFailures(email, ip) {
  await prisma.loginAttempt.deleteMany({ where: { email, ipAddress: ip } });
}

/** The public part of a user, safe to send to the browser (never the password hash). */
export function publicUser(user) {
  if (!user || user.expired) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    clientId: user.clientId,
    isActive: user.isActive,
    createdAt: user.createdAt,
  };
}
