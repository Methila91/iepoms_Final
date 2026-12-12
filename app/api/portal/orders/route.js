// GET  /api/portal/orders?page — my company's orders (client view)
// POST /api/portal/orders {title, instructions, returnFormat, items[], files[]} — a client places an order
import { route, created, CLIENT } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { config } from "@/lib/config";
import { ValidationError } from "@/lib/errors";
import { validate, rows } from "@/lib/validate";
import { createOrder, FILE_RULES, FILE_LABELS } from "@/lib/orders";
import { presentClientOrder } from "@/lib/present";

async function lastSources(orderIds) {
  const revs = await prisma.revision.findMany({ where: { orderId: { in: orderIds } }, orderBy: { roundNo: "asc" }, select: { orderId: true, source: true } });
  const map = {};
  revs.forEach((r) => { map[r.orderId] = r.source; });
  return map;
}

export const GET = route(async ({ user, query }) => {
  const where = { clientId: user.clientId || -1 };
  const page = Math.max(1, Number(query.page) || 1);
  const size = 20;
  const [client, total, list, grouped] = await Promise.all([
    prisma.client.findUnique({ where: { id: user.clientId || -1 }, select: { id: true, name: true } }),
    prisma.order.count({ where }),
    prisma.order.findMany({ where, orderBy: { id: "desc" }, skip: (page - 1) * size, take: size }),
    prisma.order.groupBy({ by: ["status"], where, _count: { _all: true } }),
  ]);
  const counts = { active: 0, delivered: 0, waiting: await prisma.order.count({ where: { ...where, status: "new", confirmation: "pending" } }) };
  grouped.forEach((g) => {
    if (g.status === "delivered") counts.delivered += g._count._all;
    else if (g.status !== "cancelled") counts.active += g._count._all;
  });
  const src = await lastSources(list.map((o) => o.id));
  return { client, counts, total, page, pages: Math.max(1, Math.ceil(total / size)), orders: list.map((o) => presentClientOrder(o, src[o.id])) };
}, { access: CLIENT });

export const POST = route(async ({ user, body, ip }) => {
  const data = validate(body, { title: "required|max:150", instructions: "nullable|max:5000", returnFormat: "required|in:JPG,PNG,PSD,TIFF" }, { title: "Order name", returnFormat: "Return format" });
  const items = rows(body.items, "items");
  const links = rows(body.files, "files").filter((f) => String(f.url || "").trim() !== "").slice(0, config.maxPortalLinks);
  const files = links.map((f, i) => {
    try {
      return validate({ ...f, originalName: String(f.originalName || "").trim() || `Source files ${i + 1}`, fileFormat: f.fileFormat || "OTHER" }, FILE_RULES, FILE_LABELS);
    } catch (e) {
      throw new ValidationError({ files: [`Link ${i + 1}: ${e.message}`] });
    }
  });
  // Photos chosen in the form are uploaded right after the order is created, so then no link is needed.
  const photoCount = Number(body.photoCount) || 0;
  if (!files.length && photoCount < 1) throw new ValidationError({ files: ["Upload photos or add at least one link to your images (for example a Google Drive or Dropbox share link)."] });
  const order = await createOrder({ data: { ...data, clientId: user.clientId, priority: "normal" }, items, actor: user, source: "portal", files, ip });
  return created({ id: order.id, message: `Thank you! Order ${order.orderCode} was received.` });
}, { access: CLIENT });
