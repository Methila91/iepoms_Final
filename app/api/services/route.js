// GET  /api/services — the service catalogue with how often each was ordered (Admin)
// POST /api/services {name, category, description, unitPrice, turnaroundHours}
import { route, created, ADMIN } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { ValidationError } from "@/lib/errors";
import { validate } from "@/lib/validate";
import { audit } from "@/lib/audit";
import { presentService } from "@/lib/present";
import { pictureFor } from "@/lib/servicePicture";
import { SERVICE_RULES, SERVICE_LABELS } from "@/lib/rules";

export const GET = route(async () => {
  const list = await prisma.service.findMany({ orderBy: [{ category: "asc" }, { name: "asc" }], include: { _count: { select: { items: true } } } });
  return list.map((s) => ({ ...presentService(s), ...pictureFor(s), usageCount: s._count.items }));
}, { access: ADMIN });

export const POST = route(async ({ user, body, ip }) => {
  const d = validate(body, SERVICE_RULES, SERVICE_LABELS);
  if (await prisma.service.findUnique({ where: { name: d.name } })) throw new ValidationError({ name: ["A service with this name already exists."] });
  const s = await prisma.$transaction(async (tx) => {
    const now = new Date();
    const svc = await tx.service.create({ data: { name: d.name, category: d.category, description: d.description, unitPrice: Number(d.unitPrice).toFixed(2), turnaroundHours: Number(d.turnaroundHours), isActive: true, createdAt: now, updatedAt: now } });
    await audit(tx, { action: "service.created", actorId: user.id, details: { name: svc.name, price: Number(d.unitPrice) }, entityType: "service", entityId: svc.id, ip });
    return svc;
  });
  return created({ id: s.id, message: `Service ${s.name} was added.` });
}, { access: ADMIN });
