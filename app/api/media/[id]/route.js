// GET /api/media/{id} — shows a picture uploaded with an earlier version (read only).
import { route, idParam } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { HttpError } from "@/lib/errors";
import { canView, readImage } from "@/lib/media";

export const GET = route(async ({ user, params }) => {
  const media = await prisma.mediaFile.findUnique({ where: { id: idParam(params.id) } });
  if (!media || !(await canView(user, media))) throw new HttpError(404, "Picture not found.");
  const bytes = await readImage(media);
  return new Response(bytes, { headers: { "Content-Type": media.mimeType, "Cache-Control": media.orderId ? "private, max-age=300" : "public, max-age=86400" } });
}, { access: "guest" });
