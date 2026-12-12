// POST /api/orders/{id}/files {url, originalName, fileFormat, sizeMb} — add a file link to the current round.
// Admin adds "source" files; the assigned editor adds "output" files while In Progress.
import { route, idParam, created, STAFF } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { HttpError } from "@/lib/errors";
import { orderAbilities } from "@/lib/policy";
import { addFile } from "@/lib/orders";

export const POST = route(async ({ user, params, body, ip }) => {
  const order = await prisma.order.findUnique({ where: { id: idParam(params.id) } });
  if (!order) throw new HttpError(404, "Order not found.");
  const can = await orderAbilities(user, order);
  const kind = can.addOutput ? "output" : can.addSource ? "source" : null;
  if (!kind) throw new HttpError(403, "You cannot add files to this order now.");
  const file = await addFile({ order, kind, input: body, actor: user, ip });
  return created({ id: file.id, message: `${kind === "output" ? "Output" : "Source"} file reference added.` });
}, { access: STAFF });
