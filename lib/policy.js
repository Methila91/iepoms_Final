// Who may do what with an order.
// Each rule = role + relationship to the order + the order's status.
// The workflow engine (lib/workflow.js) checks again when an action actually runs.
import { prisma } from "@/lib/prisma";
import { FINAL_STATUSES } from "@/lib/present";

const CANCELLABLE = ["new", "assigned", "in_progress", "revision_required"];

/** Has this user ever been the editor of the order? (then they may not review it) */
export async function wasEverAssigned(orderId, userId) {
  const n = await prisma.assignment.count({ where: { orderId, editorId: userId } });
  return n > 0;
}

export async function hasReviewed(orderId, userId) {
  const n = await prisma.qcReview.count({ where: { orderId, reviewerId: userId } });
  return n > 0;
}

/** All order abilities for one user at once (used for the buttons on the order page). */
export async function orderAbilities(user, order) {
  const role = user.role;
  const status = order.status;
  const isAdmin = role === "admin";
  const isAssignedEditor = role === "editor" && order.assignedEditorId === user.id;
  const open = !FINAL_STATUSES.includes(status);
  const everAssigned = role === "qc" ? await wasEverAssigned(order.id, user.id) : false;
  const reviewed = role === "qc" ? await hasReviewed(order.id, user.id) : false;
  const pending = order.confirmation === "pending";
  return {
    view: isAdmin || isAssignedEditor || (role === "qc" && (status === "in_qc" || reviewed)),
    edit: isAdmin && status === "new",
    assign: isAdmin && status === "new" && !pending,
    confirm: isAdmin && status === "new" && pending, // client order waiting for the company (v5)
    changePrices: isAdmin && open, // v10: delivered/cancelled orders are locked (fair price rule, lib/prices.js)
    remove: isAdmin, // v7: delete the whole order
    reassign: isAdmin && ["assigned", "in_progress", "revision_required"].includes(status),
    start: isAssignedEditor && status === "assigned",
    submit: isAssignedEditor && status === "in_progress",
    resume: isAssignedEditor && status === "revision_required",
    review: role === "qc" && status === "in_qc" && !everAssigned,
    deliver: isAdmin && status === "approved",
    cancel: isAdmin && CANCELLABLE.includes(status) && !pending, // a pending order is declined instead
    overrideDue: isAdmin && open,
    addSource: isAdmin && open,
    addOutput: isAssignedEditor && status === "in_progress",
    removeFile: isAdmin && open,
    selfReviewBlocked: role === "qc" && status === "in_qc" && everAssigned,
  };
}

/** Prisma "where" that limits an order list to what this user may see. */
export function visibleOrdersWhere(user) {
  if (user.role === "admin") return {};
  if (user.role === "editor") return { assignedEditorId: user.id };
  if (user.role === "qc") return { OR: [{ status: "in_qc" }, { reviews: { some: { reviewerId: user.id } } }] };
  if (user.role === "client") return { clientId: user.clientId || -1 };
  return { id: -1 };
}
