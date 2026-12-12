// Turns database rows into the JSON the frontend receives.
// Dates leave as ISO strings in UTC ("2026-12-08T04:00:00.000Z"); the frontend shows them in Bangladesh time.
import { config } from "@/lib/config";

export const STATUS_LABELS = {
  new: "New",
  assigned: "Assigned",
  in_progress: "In Progress",
  in_qc: "In QC",
  revision_required: "Revision Required",
  approved: "Approved",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const FINAL_STATUSES = ["delivered", "cancelled"];

/** Prisma include that every order presenter needs. */
export const ORDER_INCLUDE = {
  client: { select: { id: true, name: true, country: true } },
  editor: { select: { id: true, name: true } },
  createdBy: { select: { id: true, name: true } },
};

export const money = (d) => (d === null || d === undefined ? 0 : Number(d));

export function presentOrder(o, now = new Date()) {
  const due = new Date(o.dueAt);
  const open = !FINAL_STATUSES.includes(o.status);
  const overdue = open && due < now;
  const dueSoon = open && !overdue && due.getTime() - now.getTime() <= config.dueSoonHours * 3600 * 1000;
  return {
    id: o.id,
    orderCode: o.orderCode,
    title: o.title,
    instructions: o.instructions,
    status: o.status,
    statusLabel: STATUS_LABELS[o.status] || o.status,
    confirmation: o.confirmation || "confirmed", // confirmed | pending | declined
    declineReason: o.declineReason || null,
    confirmedAt: o.confirmedAt || null,
    priority: o.priority,
    returnFormat: o.returnFormat,
    source: o.source,
    receivedAt: o.receivedAt,
    dueAt: o.dueAt,
    dueOverridden: o.dueOverridden,
    deliveredAt: o.deliveredAt,
    isOnTime: o.isOnTime,
    revisionCount: o.revisionCount,
    round: o.revisionCount + 1,
    totalAmount: money(o.totalAmount),
    client: o.client ? { id: o.client.id, name: o.client.name, country: o.client.country } : null,
    editor: o.editor ? { id: o.editor.id, name: o.editor.name } : null,
    createdBy: o.createdBy ? o.createdBy.name : null,
    createdAt: o.createdAt,
    overdue,
    dueSoon,
    isFinal: !open,
  };
}

/**
 * What clients see of their own order: friendly statuses only. Internal QC rejections, staff names
 * and prices of other clients are never sent. lastRevisionSource: "client" | "qc" | null.
 */
export function clientStatus(status, lastRevisionSource, confirmation = "confirmed") {
  if (confirmation === "pending" && status === "new") return ["Waiting for confirmation", "received"];
  if (confirmation === "declined") return ["Declined", "cancelled"];
  if (status === "revision_required") {
    return lastRevisionSource === "client" ? ["Revision in progress", "production"] : ["In production", "production"];
  }
  switch (status) {
    case "new": return ["Received", "received"];
    case "assigned":
    case "in_progress": return ["In production", "production"];
    case "in_qc": return ["Quality check", "quality"];
    case "approved": return ["Ready for delivery", "quality"];
    case "delivered": return ["Delivered", "delivered"];
    default: return ["Cancelled", "cancelled"];
  }
}

export function presentClientOrder(o, lastRevisionSource) {
  const [label, stage] = clientStatus(o.status, lastRevisionSource, o.confirmation);
  return {
    id: o.id,
    orderCode: o.orderCode,
    title: o.title,
    instructions: o.instructions,
    statusLabel: label,
    stage, // received | production | quality | delivered | cancelled
    returnFormat: o.returnFormat,
    receivedAt: o.receivedAt,
    dueAt: o.dueAt,
    deliveredAt: o.deliveredAt,
    totalAmount: money(o.totalAmount),
    isFinal: FINAL_STATUSES.includes(o.status),
    confirmation: o.confirmation || "confirmed",
    declineReason: o.confirmation === "declined" ? o.declineReason : null,
  };
}

export function presentUser(u) {
  return { id: u.id, name: u.name, email: u.email, role: u.role, clientId: u.clientId, isActive: u.isActive, signupStatus: u.signupStatus || "approved", createdAt: u.createdAt };
}

export function presentService(s) {
  return {
    id: s.id,
    name: s.name,
    category: s.category,
    description: s.description,
    unitPrice: money(s.unitPrice),
    turnaroundHours: s.turnaroundHours,
    isActive: s.isActive,
    imageUrl: s.imageUrl || null,
  };
}

export function parseDetails(text) {
  if (!text) return {};
  try {
    const d = JSON.parse(text);
    return d && typeof d === "object" ? d : {};
  } catch {
    return {};
  }
}
