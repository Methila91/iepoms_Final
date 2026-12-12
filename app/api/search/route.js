// GET /api/search?q — quick search (Ctrl+K): pages, orders and (Admin) clients this user may open.
import { route } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { visibleOrdersWhere } from "@/lib/policy";
import { STATUS_LABELS, clientStatus } from "@/lib/present";

const PAGES = {
  admin: [["Dashboard", "/dashboard"], ["Orders", "/orders"], ["New order", "/orders/new"], ["Workflow board", "/board"], ["Deadline calendar", "/calendar"], ["Clients", "/clients"], ["Services", "/services"], ["Staff users", "/users"], ["Reports", "/reports"], ["Audit log", "/audit"]],
  editor: [["Dashboard", "/dashboard"], ["My tasks", "/tasks"], ["My orders", "/orders"], ["Workflow board", "/board"], ["Deadline calendar", "/calendar"]],
  qc: [["Dashboard", "/dashboard"], ["QC queue", "/qc"], ["Reviewed orders", "/orders"], ["Workflow board", "/board"], ["Deadline calendar", "/calendar"]],
  client: [["My orders", "/portal"], ["New order", "/portal/orders/new"]],
};

export const GET = route(async ({ user, query }) => {
  const q = String(query.q || "").trim().slice(0, 60);
  const results = [];
  for (const [label, path] of [...PAGES[user.role], ["Notifications", "/notifications"], ["Change password", "/account/password"]]) {
    if (!q || label.toLowerCase().includes(q.toLowerCase())) results.push({ type: "Page", label, sub: "", path });
  }
  if (q) {
    const orders = await prisma.order.findMany({
      where: { AND: [visibleOrdersWhere(user), { OR: [{ orderCode: { contains: q } }, { title: { contains: q } }, ...(user.role === "client" ? [] : [{ client: { name: { contains: q } } }])] }] },
      orderBy: { id: "desc" }, take: 8, include: { client: { select: { name: true } } },
    });
    for (const o of orders) {
      const isClient = user.role === "client";
      results.push({ type: "Order", label: `${o.orderCode} · ${o.title}`, sub: isClient ? clientStatus(o.status, null, o.confirmation)[0] : `${o.client.name} · ${STATUS_LABELS[o.status]}`, path: `${isClient ? "/portal/orders/" : "/orders/"}${o.id}` });
    }
    if (user.role === "admin") {
      const clients = await prisma.client.findMany({ where: { name: { contains: q } }, take: 5, orderBy: { name: "asc" } });
      clients.forEach((c) => results.push({ type: "Client", label: c.name, sub: c.country || "", path: `/clients/${c.id}` }));
    }
  }
  return { query: q, results: results.slice(0, 20) };
});
