// GET /api/clients/{id} — client details, its portal logins and its orders. PUT — edit (Admin).
import { route, idParam, ADMIN } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { HttpError } from "@/lib/errors";
import { validate } from "@/lib/validate";
import { audit } from "@/lib/audit";
import { presentOrder, presentUser, ORDER_INCLUDE } from "@/lib/present";
import { CLIENT_RULES } from "@/lib/rules";

export const GET = route(async ({ params }) => {
  const id = idParam(params.id);
  const client = await prisma.client.findUnique({ where: { id } });
  if (!client) throw new HttpError(404, "Client not found.");
  const [logins, orders] = await Promise.all([
    prisma.user.findMany({ where: { clientId: id, role: "client" }, orderBy: { name: "asc" } }),
    prisma.order.findMany({ where: { clientId: id }, orderBy: { id: "desc" }, include: ORDER_INCLUDE }),
  ]);
  const now = new Date();
  return { client, logins: logins.map(presentUser), orders: orders.map((o) => presentOrder(o, now)) };
}, { access: ADMIN });

export const PUT = route(async ({ user, params, body, ip }) => {
  const id = idParam(params.id);
  if (!(await prisma.client.findUnique({ where: { id } }))) throw new HttpError(404, "Client not found.");
  const data = validate(body, CLIENT_RULES, { name: "Client name" });
  await prisma.$transaction(async (tx) => {
    await tx.client.update({ where: { id }, data });
    await audit(tx, { action: "client.updated", actorId: user.id, details: { name: data.name }, entityType: "client", entityId: id, ip });
  });
  return { id, message: "Client details saved." };
}, { access: ADMIN });
