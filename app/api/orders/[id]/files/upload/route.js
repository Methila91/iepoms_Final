// POST /api/orders/{id}/files/upload (multipart, field "file") — upload pictures to the current round.
// Same rules as adding a link: Admin adds "source" pictures; the assigned editor adds "output" pictures while In Progress.
import { route, idParam, created, STAFF } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { HttpError } from "@/lib/errors";
import { orderAbilities } from "@/lib/policy";
import { addUploadedFiles } from "@/lib/orders";
import { filesFromForm } from "@/lib/media";

export const POST = route(async ({ user, params, form, ip }) => {
  const order = await prisma.order.findUnique({ where: { id: idParam(params.id) } });
  if (!order) throw new HttpError(404, "Order not found.");
  const can = await orderAbilities(user, order);
  const kind = can.addOutput ? "output" : can.addSource ? "source" : null;
  if (!kind) throw new HttpError(403, "You cannot add files to this order now.");
  const files = await filesFromForm(form);
  const saved = await addUploadedFiles({ order, kind, files, actor: user, ip });
  return created({ files: saved, message: `${saved.length} ${kind === "output" ? "output" : "source"} picture(s) uploaded.` });
}, { access: STAFF });
