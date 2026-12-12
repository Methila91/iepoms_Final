// GET  /api/orders?q&status&priority&clientId&editorId&overdue&from&to&sort&page  (staff; filtered by role)
// POST /api/orders {clientId, title, instructions, priority, returnFormat, receivedAt, items[]}  (Admin)
import { route, created, STAFF, ADMIN } from "@/lib/api";
import { validate, rows, localToUtc } from "@/lib/validate";
import { searchOrders, createOrder, ORDER_RULES, ORDER_LABELS } from "@/lib/orders";
import { presentOrder } from "@/lib/present";

export const GET = route(async ({ user, query }) => {
  const r = await searchOrders(user, query);
  const now = new Date();
  return { ...r, rows: r.rows.map((o) => presentOrder(o, now)) };
}, { access: STAFF });

export const POST = route(async ({ user, body, ip }) => {
  const data = validate(body, ORDER_RULES, ORDER_LABELS);
  const items = rows(body.items, "items");
  const order = await createOrder({ data, items, actor: user, receivedAt: localToUtc(data.receivedAt), ip });
  return created({ id: order.id, message: `Order ${order.orderCode} was created.` });
}, { access: ADMIN });
