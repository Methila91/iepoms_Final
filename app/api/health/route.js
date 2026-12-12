// GET /api/health — is the backend running and can it reach the database? (used by the "Live" light)
import { route } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export const GET = route(async () => {
  let database = "connected";
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    database = "unavailable";
  }
  return { ok: database === "connected", database, time: new Date() };
}, { access: "guest" });
