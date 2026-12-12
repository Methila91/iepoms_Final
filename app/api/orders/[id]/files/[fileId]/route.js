// DELETE /api/orders/{id}/files/{fileId} — remove a file link (Admin, order not final). Kept in the audit log.
import { route, idParam, ADMIN } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { HttpError } from "@/lib/errors";
import { removeFile } from "@/lib/orders";

export const DELETE = route(async ({ user, params, ip }) => {
  const order = await prisma.order.findUnique({ where: { id: idParam(params.id) } });
  if (!order) throw new HttpError(404, "Order not found.");
  await removeFile({ order, fileId: idParam(params.fileId), actor: user, ip });
  return { message: "File reference removed." };
}, { access: ADMIN });
