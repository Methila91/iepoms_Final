// The order workflow engine: the only place where an order's status changes.
// Transitions T1–T10 (see TRANSITIONS below).
//
// Every step runs in ONE database transaction:
//   read the order → check the transition, role and step rules → conditional UPDATE
//   (… WHERE id = ? AND status = <old status>, so two people cannot act at once)
//   → extra rows (assignment, review, revision, delivery) → audit entry → notifications.
// If anything fails, nothing is saved.
import { prisma } from "@/lib/prisma";
import { config } from "@/lib/config";
import { WorkflowError } from "@/lib/errors";
import { audit, notifyWorkflow } from "@/lib/audit";
import { STATUS_LABELS, FINAL_STATUSES } from "@/lib/present";
import { dueFrom } from "@/lib/orders";

export const TRANSITIONS = {
  assign: { code: "T1", from: ["new"], to: "assigned", roles: ["admin"] },
  start: { code: "T2", from: ["assigned"], to: "in_progress", roles: ["editor"] },
  submit: { code: "T3", from: ["in_progress"], to: "in_qc", roles: ["editor"] },
  approve: { code: "T4", from: ["in_qc"], to: "approved", roles: ["qc"] },
  reject: { code: "T5", from: ["in_qc"], to: "revision_required", roles: ["qc"] },
  resume: { code: "T6", from: ["revision_required"], to: "in_progress", roles: ["editor"] },
  deliver: { code: "T7", from: ["approved"], to: "delivered", roles: ["admin"] },
  cancel: { code: "T8", from: ["new", "assigned", "in_progress", "revision_required"], to: "cancelled", roles: ["admin"] },
  client_revision: { code: "T9", from: ["delivered"], to: "revision_required", roles: ["client"] },
  decline: { code: "T10", from: ["new"], to: "cancelled", roles: ["admin"] }, // v5: company declines a client order
};

export const currentRound = (order) => order.revisionCount + 1;

function requireReason(reason, what) {
  const r = String(reason || "").trim();
  if (r.length < config.minReasonLength) throw new WorkflowError(`${what} needs a reason of at least ${config.minReasonLength} characters.`);
  if (r.length > 2000) throw new WorkflowError("The reason must not exceed 2,000 characters.");
  return r;
}

const blankToNull = (v) => {
  const t = v === null || v === undefined ? "" : String(v).trim();
  return t === "" ? null : t;
};

function requireRole(actor, roles, what) {
  if (!roles.includes(actor.role) || !actor.isActive) throw new WorkflowError(`Your role is not allowed to ${what}.`);
}

function requireAssignedEditor(order, actor) {
  if (order.assignedEditorId !== actor.id) throw new WorkflowError("Only the editor currently assigned to this order can do this.");
}

async function requireIndependentReviewer(tx, order, actor) {
  const n = await tx.assignment.count({ where: { orderId: order.id, editorId: actor.id } });
  if (n > 0) throw new WorkflowError("You cannot review an order you have worked on as an editor.");
}

async function requireActiveEditor(tx, editorId) {
  const editor = await tx.user.findUnique({ where: { id: Number(editorId) || 0 } });
  if (!editor || editor.role !== "editor" || !editor.isActive) throw new WorkflowError("Please choose an active editor.");
  return editor;
}

async function loadOrder(tx, id) {
  const order = await tx.order.findUnique({ where: { id }, include: { client: { select: { id: true, name: true } } } });
  if (!order) throw new WorkflowError("Order not found.");
  return order;
}

/**
 * Runs one transition. guard(tx, order) checks the step's own rules and returns
 * { data: extra columns, after: async (tx) => extra rows, details: audit details }.
 */
async function transition(action, orderId, actor, guard, ip) {
  const rule = TRANSITIONS[action];
  return prisma.$transaction(async (tx) => {
    const order = await loadOrder(tx, orderId);
    const from = order.status;
    if (!rule.from.includes(from)) {
      throw new WorkflowError(`This action is not allowed: the order is ${STATUS_LABELS[from]} and cannot move to ${STATUS_LABELS[rule.to]}.`);
    }
    requireRole(actor, rule.roles, "perform this action");
    const plan = { data: {}, after: null, details: {}, ...(await guard(tx, order)) };

    const result = await tx.order.updateMany({
      where: { id: orderId, status: from }, // only if nobody changed the status meanwhile
      data: { ...plan.data, status: rule.to, previousStatus: from, updatedAt: new Date() },
    });
    if (result.count !== 1) throw new WorkflowError("This order was changed by another user. Please refresh and try again.");

    if (plan.after) await plan.after(tx);
    await audit(tx, { action: `order.${action}`, orderId, actorId: actor.id, from, to: rule.to, details: plan.details, ip });
    const updated = await loadOrder(tx, orderId);
    await notifyWorkflow(tx, action, updated, actor.id, plan.details);
    return updated;
  });
}

/* ------------------------------------------------------------------ the steps */

export function assign(orderId, editorId, actor, ip) {
  return transition("assign", orderId, actor, async (tx, order) => {
    if (order.confirmation === "pending") throw new WorkflowError("Confirm this client order first, then assign an editor.");
    const editor = await requireActiveEditor(tx, editorId);
    const items = await tx.orderItem.count({ where: { orderId: order.id } });
    if (items === 0) throw new WorkflowError("Add at least one order item before assigning an editor.");
    return {
      data: { assignedEditorId: editor.id },
      after: (t) => t.assignment.create({ data: { orderId: order.id, editorId: editor.id, assignedById: actor.id, assignedAt: new Date() } }),
      details: { editor_id: editor.id, editor: editor.name },
    };
  }, ip);
}

export function start(orderId, actor, ip) {
  return transition("start", orderId, actor, async (tx, order) => {
    requireAssignedEditor(order, actor);
    return {};
  }, ip);
}

export function resume(orderId, actor, ip) {
  return transition("resume", orderId, actor, async (tx, order) => {
    requireAssignedEditor(order, actor);
    return { details: { round: currentRound(order) } };
  }, ip);
}

export function submit(orderId, actor, ip) {
  return transition("submit", orderId, actor, async (tx, order) => {
    requireAssignedEditor(order, actor);
    const round = currentRound(order);
    const outputs = await tx.orderFile.count({ where: { orderId: order.id, roundNo: round, kind: "output" } });
    if (outputs === 0) throw new WorkflowError(`Add at least one output file reference for round ${round} before submitting to QC.`);
    return { details: { round } };
  }, ip);
}

export function approve(orderId, actor, comments, ip) {
  return transition("approve", orderId, actor, async (tx, order) => {
    await requireIndependentReviewer(tx, order, actor);
    const round = currentRound(order);
    return {
      after: (t) => t.qcReview.create({
        data: { orderId: order.id, roundNo: round, reviewerId: actor.id, decision: "approved", comments: blankToNull(comments), reviewedAt: new Date() },
      }),
      details: { round },
    };
  }, ip);
}

export function reject(orderId, actor, reason, ip) {
  return transition("reject", orderId, actor, async (tx, order) => {
    await requireIndependentReviewer(tx, order, actor);
    const why = requireReason(reason, "A revision request");
    const round = currentRound(order);
    const next = round + 1;
    return {
      data: { revisionCount: order.revisionCount + 1 },
      after: async (t) => {
        const now = new Date();
        await t.qcReview.create({ data: { orderId: order.id, roundNo: round, reviewerId: actor.id, decision: "revision_required", comments: why, reviewedAt: now } });
        await t.revision.create({ data: { orderId: order.id, roundNo: next, source: "qc", reason: why, requestedById: actor.id, requestedAt: now } });
      },
      details: { round, next_round: next, reason: why },
    };
  }, ip);
}

export function deliver(orderId, actor, reference, notes, ip) {
  return transition("deliver", orderId, actor, async (tx, order) => {
    const ref = String(reference || "").trim();
    if (!ref || ref.length > 255) throw new WorkflowError("A delivery reference (1–255 characters) is required.");
    const latest = await tx.qcReview.findFirst({ where: { orderId: order.id }, orderBy: { roundNo: "desc" } });
    if (!latest || latest.decision !== "approved") throw new WorkflowError("The latest QC decision must be an approval before delivery.");
    const now = new Date();
    const onTime = now <= order.dueAt;
    return {
      data: { deliveredAt: now, isOnTime: onTime },
      after: (t) => t.delivery.create({
        data: { orderId: order.id, roundNo: currentRound(order), deliveredById: actor.id, deliveryReference: ref, notes: blankToNull(notes), deliveredAt: now },
      }),
      details: { reference: ref, on_time: onTime, due_at: order.dueAt },
    };
  }, ip);
}

export function clientRevision(orderId, actor, reason, ip) {
  return transition("client_revision", orderId, actor, async (tx, order) => {
    if (actor.clientId !== order.clientId) throw new WorkflowError("You can only request revisions on your own orders.");
    const days = config.clientRevisionDays;
    if (!order.deliveredAt || order.deliveredAt.getTime() < Date.now() - days * 86400000) {
      throw new WorkflowError(`Revisions can be requested up to ${days} days after delivery.`);
    }
    const why = requireReason(reason, "A revision request");
    const next = currentRound(order) + 1;
    const items = await tx.orderItem.findMany({ where: { orderId: order.id }, include: { service: { select: { turnaroundHours: true } } } });
    const hours = Math.max(24, ...items.map((i) => i.service.turnaroundHours));
    const newDue = new Date(Date.now() + hours * 3600 * 1000);
    return {
      data: { revisionCount: order.revisionCount + 1, dueAt: newDue, dueOverridden: false, deliveredAt: null, isOnTime: null },
      after: (t) => t.revision.create({ data: { orderId: order.id, roundNo: next, source: "client", reason: why, requestedById: actor.id, requestedAt: new Date() } }),
      details: { next_round: next, reason: why, new_due_at: newDue, source: "client" },
    };
  }, ip);
}

export function cancel(orderId, actor, reason, ip) {
  return transition("cancel", orderId, actor, async (tx, order) => {
    const why = requireReason(reason, "A cancellation");
    return {
      after: order.assignedEditorId
        ? (t) => t.assignment.updateMany({ where: { orderId: order.id, endedAt: null }, data: { endedAt: new Date() } })
        : null,
      details: { reason: why },
    };
  }, ip);
}

/** Change the editor without changing the status. */
export function reassign(orderId, editorId, actor, ip) {
  return prisma.$transaction(async (tx) => {
    const order = await loadOrder(tx, orderId);
    requireRole(actor, ["admin"], "reassign an editor");
    if (!["assigned", "in_progress", "revision_required"].includes(order.status)) {
      throw new WorkflowError("An editor can only be reassigned while the order is Assigned, In Progress or Revision Required.");
    }
    const editor = await requireActiveEditor(tx, editorId);
    if (order.assignedEditorId === editor.id) throw new WorkflowError("This editor is already assigned to the order.");
    const now = new Date();
    const res = await tx.order.updateMany({
      where: { id: orderId, status: order.status, assignedEditorId: order.assignedEditorId },
      data: { assignedEditorId: editor.id, updatedAt: now },
    });
    if (res.count !== 1) throw new WorkflowError("This order was changed by another user. Please refresh and try again.");
    await tx.assignment.updateMany({ where: { orderId, endedAt: null }, data: { endedAt: now } });
    await tx.assignment.create({ data: { orderId, editorId: editor.id, assignedById: actor.id, assignedAt: now } });
    const old = order.assignedEditorId ? await tx.user.findUnique({ where: { id: order.assignedEditorId } }) : null;
    await audit(tx, { action: "order.reassigned", orderId, actorId: actor.id, from: order.status, to: order.status, details: { from_editor: old ? old.name : null, to_editor: editor.name }, ip });
    const updated = await loadOrder(tx, orderId);
    await notifyWorkflow(tx, "reassign", updated, actor.id);
    return updated;
  });
}

/** Admin changes the due time, with a reason. */
export function overrideDue(orderId, newDue, actor, reason, ip) {
  return prisma.$transaction(async (tx) => {
    const order = await loadOrder(tx, orderId);
    requireRole(actor, ["admin"], "override a due time");
    if (FINAL_STATUSES.includes(order.status)) throw new WorkflowError("The due time of a delivered or cancelled order cannot be changed.");
    const why = requireReason(reason, "A due time override");
    if (!(newDue instanceof Date) || Number.isNaN(newDue.getTime())) throw new WorkflowError("Please enter a valid date and time.");
    if (newDue <= order.receivedAt) throw new WorkflowError("The new due time must be after the time the order was received.");
    await tx.order.update({ where: { id: orderId }, data: { dueAt: newDue, dueOverridden: true } });
    await audit(tx, { action: "order.due_overridden", orderId, actorId: actor.id, from: order.status, to: order.status, details: { old_due_at: order.dueAt, new_due_at: newDue, reason: why }, ip });
    const updated = await loadOrder(tx, orderId);
    await notifyWorkflow(tx, "due_overridden", updated, actor.id);
    return updated;
  });
}

/* ------------------------------------------------------------------ v5: confirming client orders */

/**
 * The company accepts a client order that is waiting for confirmation. The status stays New
 * (an editor is assigned next). Unless the due time was set by hand, the expected delivery is
 * counted again from now, because work cannot start before the order is confirmed.
 */
export async function confirmOrder(orderId, actor, ip) {
  requireRole(actor, ["admin"], "confirm orders");
  return prisma.$transaction(async (tx) => {
    const order = await loadOrder(tx, orderId);
    if (order.status !== "new" || order.confirmation !== "pending") throw new WorkflowError("This order is not waiting for confirmation.");
    const items = await tx.orderItem.findMany({ where: { orderId }, include: { service: { select: { turnaroundHours: true } } } });
    if (!items.length) throw new WorkflowError("The order has no services. Edit it before confirming.");
    const now = new Date();
    const dueAt = order.dueOverridden ? order.dueAt : dueFrom(now, items.map((i) => i.service.turnaroundHours));
    const result = await tx.order.updateMany({
      where: { id: orderId, status: "new", confirmation: "pending" },
      data: { confirmation: "confirmed", confirmedAt: now, confirmedById: actor.id, dueAt, updatedAt: now },
    });
    if (result.count !== 1) throw new WorkflowError("This order was changed by another user. Please refresh and try again.");
    await audit(tx, { action: "order.confirm", orderId, actorId: actor.id, from: "new", to: "new", details: { due_at: dueAt.toISOString() }, ip });
    const updated = await loadOrder(tx, orderId);
    await notifyWorkflow(tx, "confirm", updated, actor.id);
    return updated;
  });
}

/** The company declines a client order that is waiting for confirmation (the order is closed). */
export function declineOrder(orderId, actor, reason, ip) {
  return transition("decline", orderId, actor, async (tx, order) => {
    if (order.confirmation !== "pending") throw new WorkflowError("Only orders waiting for confirmation can be declined. Use Cancel instead.");
    const why = requireReason(reason, "Declining an order");
    return {
      data: { confirmation: "declined", declineReason: why, confirmedAt: new Date(), confirmedById: actor.id },
      details: { reason: why },
    };
  }, ip);
}
