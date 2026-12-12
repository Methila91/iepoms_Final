// POST /api/portal/orders/{id}/revision {reason} — the client asks for changes after delivery (T9).
import { route, idParam, CLIENT } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { HttpError } from "@/lib/errors";
import { scalar } from "@/lib/validate";
import { clientRevision } from "@/lib/workflow";

export const POST = route(async ({ user, params, body, ip }) => {
  const id = idParam(params.id);
  const order = await prisma.order.findUnique({ where: { id } });
  if (!order || order.clientId !== user.clientId) throw new HttpError(404, "Order not found.");
  await clientRevision(id, user, scalar(body.reason) ?? "", ip);
  return { message: "Your revision request was sent to our team. We will update you here." };
}, { access: CLIENT });
