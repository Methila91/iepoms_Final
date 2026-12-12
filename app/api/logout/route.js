// POST /api/logout
import { route } from "@/lib/api";
import { endSession } from "@/lib/auth";

export const POST = route(async () => {
  await endSession();
  return { user: null };
}, { access: "guest" });
