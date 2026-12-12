// Audit trail and notifications. Both are written inside the same database transaction as the
// change they describe, so there is never a change without its audit entry.

/** Write one audit entry. db = prisma or a transaction (tx). */
export async function audit(db, { action, orderId = null, actorId = null, from = null, to = null, details = {}, entityType = null, entityId = null, ip = null }) {
  await db.auditLog.create({
    data: {
      action,
      orderId,
      actorId,
      fromStatus: from,
      toStatus: to,
      details: JSON.stringify(details || {}),
      entityType,
      entityId,
      ipAddress: ip,
      createdAt: new Date(),
    },
  });
}

const short = (text) => {
  const t = String(text || "").replace(/\s+/g, " ").trim();
  return t.length > 80 ? `${t.slice(0, 77)}…` : t;
};

async function roleUsers(db, role) {
  const list = await db.user.findMany({ where: { role, isActive: true }, select: { id: true } });
  return list.map((u) => u.id);
}

async function clientUsers(db, clientId) {
  const list = await db.user.findMany({ where: { role: "client", clientId, isActive: true }, select: { id: true } });
  return list.map((u) => u.id);
}

async function send(db, userIds, order, type, title, actorId) {
  const isClient = type.startsWith("client.");
  const unique = [...new Set(userIds)].filter((id) => id && id !== actorId);
  if (!unique.length) return;
  await db.notification.createMany({
    data: unique.map((userId) => ({
      userId,
      orderId: order.id,
      type,
      title: title.slice(0, 200),
      link: `${isClient ? "/portal/orders/" : "/orders/"}${order.id}`,
      isRead: false,
      createdAt: new Date(),
    })),
  });
}

/** Who hears about which workflow step. */
export async function notifyWorkflow(db, action, order, actorId, details = {}) {
  const code = order.orderCode;
  const editor = order.assignedEditorId ? [order.assignedEditorId] : [];
  switch (action) {
    case "created":
      if (order.source === "portal") {
        await send(db, await roleUsers(db, "admin"), order, "order.new", `New client order ${code} from ${order.client ? order.client.name : "a client"} is waiting for confirmation`, actorId);
      }
      await send(db, await clientUsers(db, order.clientId), order, "client.received", order.confirmation === "pending" ? `We received your order ${code}. We will confirm it shortly.` : `We received your order ${code}: ${order.title}`, actorId);
      break;
    case "confirm":
      await send(db, await clientUsers(db, order.clientId), order, "client.confirmed", `Your order ${code} was confirmed`, actorId);
      break;
    case "decline":
      await send(db, await clientUsers(db, order.clientId), order, "client.declined", `Your order ${code} was declined: ${short(details.reason)}`, actorId);
      break;
    case "assign":
      await send(db, editor, order, "task.assigned", `New task assigned: ${code} · ${order.title}`, actorId);
      await send(db, await clientUsers(db, order.clientId), order, "client.production", `Your order ${code} is now in production`, actorId);
      break;
    case "reassign":
      await send(db, editor, order, "task.assigned", `Order ${code} was reassigned to you`, actorId);
      break;
    case "submit":
      await send(db, await roleUsers(db, "qc"), order, "qc.waiting", `${code} is waiting for QC (round ${details.round ?? "?"})`, actorId);
      break;
    case "approve":
      await send(db, await roleUsers(db, "admin"), order, "order.approved", `${code} passed QC and is ready to deliver`, actorId);
      await send(db, editor, order, "task.approved", `QC approved your work on ${code}`, actorId);
      break;
    case "reject":
      await send(db, editor, order, "task.revision", `QC requested a revision on ${code}: ${short(details.reason)}`, actorId);
      break;
    case "deliver":
      await send(db, await clientUsers(db, order.clientId), order, "client.delivered", `Your order ${code} has been delivered`, actorId);
      await send(db, editor, order, "task.delivered", `${code} was delivered to the client`, actorId);
      break;
    case "cancel":
      await send(db, editor, order, "task.cancelled", `${code} was cancelled`, actorId);
      await send(db, await clientUsers(db, order.clientId), order, "client.cancelled", `Your order ${code} was cancelled`, actorId);
      break;
    case "client_revision":
      await send(db, [...editor, ...(await roleUsers(db, "admin"))], order, "order.client_revision", `Client requested a revision on ${code}: ${short(details.reason)}`, actorId);
      await send(db, await clientUsers(db, order.clientId), order, "client.revision", `Your revision request for ${code} was received`, actorId);
      break;
    case "due_overridden":
      await send(db, editor, order, "task.due", `Due time changed for ${code}`, actorId);
      await send(db, await clientUsers(db, order.clientId), order, "client.due", `The expected delivery time for ${code} was updated`, actorId);
      break;
    default:
      break;
  }
}
