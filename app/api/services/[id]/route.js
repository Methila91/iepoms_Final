// PUT /api/services/{id} — change a service. Existing orders keep the price saved when they were created.
import { route, idParam, ADMIN } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { HttpError, ValidationError } from "@/lib/errors";
import { validate } from "@/lib/validate";
import { audit } from "@/lib/audit";
import { presentService } from "@/lib/present";
import { SERVICE_RULES, SERVICE_LABELS } from "@/lib/rules";

export const GET = route(async ({ params }) => {
  const s = await prisma.service.findUnique({ where: { id: idParam(params.id) } });
  if (!s) throw new HttpError(404, "Service not found.");
  return presentService(s);
}, { access: ADMIN });

export const PUT = route(async ({ user, params, body, ip }) => {
  const id = idParam(params.id);
  const old = await prisma.service.findUnique({ where: { id } });
  if (!old) throw new HttpError(404, "Service not found.");
  const d = validate(body, SERVICE_RULES, SERVICE_LABELS);
  const clash = await prisma.service.findUnique({ where: { name: d.name } });
  if (clash && clash.id !== id) throw new ValidationError({ name: ["A service with this name already exists."] });
  await prisma.$transaction(async (tx) => {
    await tx.service.update({ where: { id }, data: { name: d.name, category: d.category, description: d.description, unitPrice: Number(d.unitPrice).toFixed(2), turnaroundHours: Number(d.turnaroundHours) } });
    await audit(tx, { action: "service.updated", actorId: user.id, details: { name: d.name, old_price: Number(old.unitPrice), new_price: Number(d.unitPrice), old_hours: old.turnaroundHours, new_hours: Number(d.turnaroundHours) }, entityType: "service", entityId: id, ip });
  });
  return { id, message: "Service saved. New orders use the new values." };
}, { access: ADMIN });
