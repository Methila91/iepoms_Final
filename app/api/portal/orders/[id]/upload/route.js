// POST /api/portal/orders/{id}/upload (multipart, field "file") — a client uploads photos to their own order
// while it is still New (before editing starts). They become "source" pictures of round 1.
import { route, idParam, created } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { HttpError } from "@/lib/errors";
import { addUploadedFiles } from "@/lib/orders";
import { filesFromForm } from "@/lib/media";

export const POST = route(async ({ user, params, form, ip }) => {
  const order = await prisma.order.findUnique({ where: { id: idParam(params.id) } });
  if (!order || order.clientId !== user.clientId) throw new HttpError(404, "Order not found.");
  if (order.status !== "new" || order.confirmation === "declined") throw new HttpError(409, "Photos can be added only while the order has not started yet. Please contact us.");
  const files = await filesFromForm(form);
  const saved = await addUploadedFiles({ order, kind: "source", files, actor: user, ip });
  return created({ files: saved, message: `${saved.length} photo(s) added to your order.` });
}, { access: ["client"] });
