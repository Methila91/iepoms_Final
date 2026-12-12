// npm run backend -- <command>
// Operates the database straight from the backend (terminal) through Prisma, without the website.
// Every change runs inside one Prisma transaction and is written to the audit log, the same way the
// admin panel does it, so the change shows in the admin panel (Orders, Services, Audit log) afterwards.
//
//   npm run backend                                   help
//   npm run backend -- orders                         list the latest orders
//   npm run backend -- order <ORDER-CODE>             one order with its lines
//   npm run backend -- order-price <CODE> <LINE-ID> <PRICE> "<reason>"   lower a line price (fair price rule)
//   npm run backend -- order-delete <ORDER-CODE>      remove an order (asks you to type the code)
//   npm run backend -- services                       list services and prices
//   npm run backend -- service-price <ID> <PRICE>     change a service price
//   npm run backend -- clients                        list clients
//   npm run backend -- client-delete <ID>             remove a client that has no orders and no portal login
//   npm run backend -- logs                           the latest audit-log entries
// Add --yes at the end to skip the typed confirmation.
const path = require("path");
const fs = require("fs");
const readline = require("readline");
const { loadEnv } = require("./env");

const ROOT = path.resolve(__dirname, "..");
const money = (v) => `$${Number(v).toFixed(2)}`;
const PRICE = /^\d{1,6}(\.\d{1,2})?$/;

function stop(message) {
  console.log(`\n  ${message}\n`);
  process.exitCode = 1;
}

function ask(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(question, (a) => { rl.close(); resolve(a.trim()); }));
}

async function confirm(word, args) {
  if (args.includes("--yes")) return true;
  const answer = await ask(`  Type ${word} to confirm: `);
  if (answer !== String(word)) { stop("Cancelled. Nothing was changed."); return false; }
  return true;
}

/** The admin account the change is recorded under in the audit log. */
async function adminActor(prisma) {
  const admin = await prisma.user.findFirst({ where: { role: "admin", isActive: true }, orderBy: { id: "asc" } });
  if (!admin) throw new Error("No active admin account found.");
  return admin;
}

function audit(tx, data) {
  return tx.auditLog.create({
    data: {
      action: data.action,
      orderId: data.orderId ?? null,
      actorId: data.actorId,
      fromStatus: data.from ?? null,
      toStatus: data.to ?? null,
      details: JSON.stringify({ ...data.details, via: "backend command (npm run backend)" }),
      entityType: data.entityType ?? null,
      entityId: data.entityId ?? null,
      ipAddress: "terminal",
      createdAt: new Date(),
    },
  });
}

const commands = {
  async orders(prisma) {
    const list = await prisma.order.findMany({ orderBy: { id: "desc" }, take: 20, include: { client: { select: { name: true } } } });
    console.table(list.map((o) => ({ code: o.orderCode, title: o.title.slice(0, 30), client: o.client.name, status: o.status, total: money(o.totalAmount) })));
    console.log(`  Showing the latest ${list.length} of ${await prisma.order.count()} orders.\n`);
  },

  async order(prisma, [code]) {
    if (!code) return stop("Write the order code, e.g.  npm run backend -- order ORD-2026-0001");
    const o = await prisma.order.findUnique({ where: { orderCode: code }, include: { client: true, items: { include: { service: true } } } });
    if (!o) return stop(`No order with code ${code}.`);
    console.log(`\n  ${o.orderCode}  ${o.title}\n  Client: ${o.client.name}   Status: ${o.status}   Total: ${money(o.totalAmount)}\n`);
    console.table(o.items.map((i) => ({ "line id": i.id, service: i.service.name, quantity: i.quantity, "unit price": money(i.unitPrice), "line total": money(i.lineTotal) })));
  },

  async "order-price"(prisma, [code, lineId, price, ...reasonWords]) {
    // Same fair price rule as the website (lib/prices.js): a higher total on a confirmed order needs the
    // client's acceptance, so from the terminal only lower prices (or prices before confirmation) are allowed.
    const reason = reasonWords.join(" ").trim();
    if (!code || !lineId || !price) return stop('Use:  npm run backend -- order-price <ORDER-CODE> <LINE-ID> <PRICE> "<reason for the client>"   (line ids: npm run backend -- order <CODE>)');
    if (!PRICE.test(price)) return stop("Enter a price like 1.25 (0 to 999999.99).");
    const actor = await adminActor(prisma);
    const o = await prisma.order.findUnique({ where: { orderCode: code }, include: { items: { include: { service: true }, orderBy: { id: "asc" } } } });
    if (!o) return stop(`No order with code ${code}.`);
    if (["delivered", "cancelled"].includes(o.status)) return stop(`${code} is ${o.status}: its price is locked.`);
    if (await prisma.priceChange.count({ where: { orderId: o.id, status: "pending" } })) return stop(`${code} has a price proposal waiting for the client. Answer or withdraw it on the order page first.`);
    const item = o.items.find((i) => i.id === Number(lineId));
    if (!item) return stop(`Line ${lineId} does not belong to ${code}. See the lines with:  npm run backend -- order ${code}`);
    const cents = Math.round(Number(price) * 100);
    const old = Math.round(Number(item.unitPrice) * 100);
    if (cents === old) return console.log("\n  The price is already that. Nothing changed.\n");
    const oldTotal = Math.round(Number(o.totalAmount) * 100);
    const newTotal = oldTotal + (cents - old) * item.quantity;
    const agreed = o.confirmation === "confirmed";
    if (agreed && newTotal > oldTotal) return stop(`${code} is confirmed: a higher price must be accepted by the client. Use "Change prices" on the order page; it sends the client a proposal.`);
    if (agreed && reason.length < 5) return stop('Add a short reason for the client at the end, e.g.  "Discount for a late delivery"');
    const lines = (list) => JSON.stringify(list.map((i) => ({ serviceId: i.serviceId, serviceName: i.service.name, quantity: i.quantity, unitPrice: Number(i.unitPrice), lineTotal: Number(i.lineTotal), instructions: i.instructions })));
    const after = o.items.map((i) => (i.id === item.id ? { ...i, unitPrice: cents / 100, lineTotal: (cents * i.quantity) / 100 } : i));
    const why = reason || "Price updated before confirmation";
    await prisma.$transaction(async (tx) => {
      await tx.orderItem.update({ where: { id: item.id }, data: { unitPrice: (cents / 100).toFixed(2), lineTotal: ((cents * item.quantity) / 100).toFixed(2) } });
      await tx.order.update({ where: { id: o.id }, data: { totalAmount: (newTotal / 100).toFixed(2) } });
      await tx.priceChange.create({ data: { orderId: o.id, status: "applied", oldTotal: (oldTotal / 100).toFixed(2), newTotal: (newTotal / 100).toFixed(2), oldLines: lines(o.items), newLines: lines(after), reason: why.slice(0, 500), proposedById: actor.id, decidedAt: new Date(), createdAt: new Date() } });
      await audit(tx, { action: "order.price_changed", orderId: o.id, actorId: actor.id, from: o.status, to: o.status, details: { total_before: oldTotal / 100, total_after: newTotal / 100, reason: why } });
      const clients = await tx.user.findMany({ where: { role: "client", clientId: o.clientId, isActive: true }, select: { id: true } });
      if (clients.length) await tx.notification.createMany({ data: clients.map((c) => ({ userId: c.id, orderId: o.id, type: "client.price_changed", title: `The price of ${code} changed: ${money(oldTotal / 100)} -> ${money(newTotal / 100)}. Reason: ${why}`.slice(0, 200), link: `/portal/orders/${o.id}`, isRead: false, createdAt: new Date() })) });
    });
    console.log(`\n  Done. ${item.service.name}: ${money(old / 100)} -> ${money(cents / 100)}. New order total ${money(newTotal / 100)}. The client was notified.\n`);
  },

  async "order-delete"(prisma, [code], args) {
    if (!code) return stop("Write the order code, e.g.  npm run backend -- order-delete ORD-2026-0001");
    const actor = await adminActor(prisma);
    const o = await prisma.order.findUnique({ where: { orderCode: code }, include: { client: { select: { name: true } }, _count: { select: { items: true, files: true, media: true } } } });
    if (!o) return stop(`No order with code ${code}.`);
    console.log(`\n  Remove ${o.orderCode} "${o.title}" (${o.client.name}, ${money(o.totalAmount)})?`);
    console.log(`  This deletes its ${o._count.items} line(s), ${o._count.files} file link(s), ${o._count.media} uploaded photo(s), assignments, QC reviews, revisions, deliveries, its client review and notifications. It cannot be undone.`);
    if (!(await confirm(o.orderCode, args))) return;
    const photos = await prisma.$transaction(async (tx) => {
      const media = await tx.mediaFile.findMany({ where: { orderId: o.id } });
      const where = { orderId: o.id };
      await tx.mediaFile.deleteMany({ where });
      await tx.priceChange.deleteMany({ where });
      await tx.notification.deleteMany({ where });
      await tx.review.deleteMany({ where });
      await tx.delivery.deleteMany({ where });
      await tx.qcReview.deleteMany({ where });
      await tx.revision.deleteMany({ where });
      await tx.assignment.deleteMany({ where });
      await tx.orderFile.deleteMany({ where });
      await tx.orderItem.deleteMany({ where });
      await tx.order.delete({ where: { id: o.id } });
      await audit(tx, { action: "order.deleted", actorId: actor.id, from: o.status, details: { order_code: o.orderCode, title: o.title, client: o.client.name, total: Number(o.totalAmount) }, entityType: "order", entityId: o.id });
      return media;
    });
    for (const m of photos) {
      const full = path.resolve(ROOT, m.storagePath);
      if (full.startsWith(ROOT + path.sep)) fs.promises.unlink(full).catch(() => {});
    }
    console.log(`\n  Done. ${o.orderCode} was removed and the removal is in the audit log.\n`);
  },

  async services(prisma) {
    const list = await prisma.service.findMany({ orderBy: [{ category: "asc" }, { id: "asc" }] });
    console.table(list.map((s) => ({ id: s.id, name: s.name, category: s.category, price: money(s.unitPrice), hours: s.turnaroundHours, active: s.isActive })));
  },

  async "service-price"(prisma, [id, price]) {
    if (!id || !price) return stop("Use:  npm run backend -- service-price <ID> <PRICE>   (ids: npm run backend -- services)");
    if (!PRICE.test(price)) return stop("Enter a price like 1.25 (0 to 999999.99).");
    const actor = await adminActor(prisma);
    const s = await prisma.service.findUnique({ where: { id: Number(id) } });
    if (!s) return stop(`No service with id ${id}.`);
    const value = Number(price).toFixed(2);
    if (Number(s.unitPrice).toFixed(2) === value) return console.log("\n  The price is already that. Nothing changed.\n");
    await prisma.$transaction(async (tx) => {
      await tx.service.update({ where: { id: s.id }, data: { unitPrice: value } });
      await audit(tx, { action: "service.updated", actorId: actor.id, details: { name: s.name, old_price: Number(s.unitPrice), new_price: Number(value), old_hours: s.turnaroundHours, new_hours: s.turnaroundHours }, entityType: "service", entityId: s.id });
    });
    console.log(`\n  Done. ${s.name}: ${money(s.unitPrice)} -> ${money(value)}. New orders use the new price; existing orders keep theirs.\n`);
  },

  async clients(prisma) {
    const list = await prisma.client.findMany({ orderBy: { id: "asc" }, include: { _count: { select: { orders: true, users: true } } } });
    console.table(list.map((c) => ({ id: c.id, name: c.name, country: c.country, orders: c._count.orders, "portal logins": c._count.users, active: c.isActive })));
  },

  async "client-delete"(prisma, [id], args) {
    if (!id) return stop("Use:  npm run backend -- client-delete <ID>   (ids: npm run backend -- clients)");
    const actor = await adminActor(prisma);
    const c = await prisma.client.findUnique({ where: { id: Number(id) }, include: { _count: { select: { orders: true, users: true, reviews: true } } } });
    if (!c) return stop(`No client with id ${id}.`);
    if (c._count.orders) return stop(`${c.name} has ${c._count.orders} order(s). Remove those first (npm run backend -- orders, then order-delete <CODE>), so no order is left without its client.`);
    if (c._count.users) return stop(`${c.name} has ${c._count.users} portal login(s). Deactivate the client in the admin panel (Clients) instead; logins keep their history.`);
    console.log(`\n  Remove client #${c.id} "${c.name}"? It cannot be undone.`);
    if (!(await confirm(c.id, args))) return;
    await prisma.$transaction(async (tx) => {
      await tx.client.delete({ where: { id: c.id } });
      await audit(tx, { action: "client.deleted", actorId: actor.id, details: { name: c.name, country: c.country }, entityType: "client", entityId: c.id });
    });
    console.log(`\n  Done. Client ${c.name} was removed and the removal is in the audit log.\n`);
  },

  async logs(prisma) {
    const list = await prisma.auditLog.findMany({ orderBy: { id: "desc" }, take: 10, include: { actor: { select: { name: true } } } });
    console.table(list.map((l) => ({ id: Number(l.id), when: l.createdAt.toISOString().replace("T", " ").slice(0, 19), action: l.action, by: l.actor ? l.actor.name : "-", details: l.details.slice(0, 60) })));
  },
};

async function main() {
  const [name, ...rest] = process.argv.slice(2);
  const params = rest.filter((a) => a !== "--yes");
  if (!name || !commands[name]) {
    console.log(fs.readFileSync(__filename, "utf8").split("\n").slice(0, 15).map((l) => l.replace(/^\/\/ ?/, "  ")).join("\n"));
    if (name) stop(`Unknown command "${name}".`);
    return;
  }
  if (!loadEnv()) return stop(".env file not found. Run: npm run setup");
  const prisma = require("../lib/db-connection.cjs").createPrisma();
  try {
    await commands[name](prisma, params, rest);
  } catch (e) {
    const msg = String(e.message || e);
    if (/ECONNREFUSED|connect|pool timeout/i.test(msg)) stop("Cannot reach MySQL. Start MySQL in XAMPP, then try again.");
    else stop(`Error: ${msg.split("\n").filter(Boolean).pop()}`);
  } finally {
    await prisma.$disconnect();
  }
}

main();
