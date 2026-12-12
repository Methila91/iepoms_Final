// POST /api/orders/{id}/{action} — one workflow step.
// action: confirm | decline | assign | reassign | start | submit | approve | reject | resume | deliver | cancel | due
// The route only accepts staff; lib/workflow.js checks the exact role, the status and the step rules.
import { route, idParam, STAFF } from "@/lib/api";
import { HttpError } from "@/lib/errors";
import { scalar, localToUtc } from "@/lib/validate";
import * as wf from "@/lib/workflow";

const text = (v) => scalar(v) ?? "";

const ACTIONS = {
  confirm: async (id, b, u, ip) => [await wf.confirmOrder(id, u, ip), "Order confirmed. The client has been notified."],
  decline: async (id, b, u, ip) => [await wf.declineOrder(id, u, text(b.reason), ip), "Order declined. The client has been notified."],
  assign: async (id, b, u, ip) => [await wf.assign(id, text(b.editorId), u, ip), "Editor assigned."],
  reassign: async (id, b, u, ip) => [await wf.reassign(id, text(b.editorId), u, ip), "Order reassigned to the new editor."],
  start: async (id, b, u, ip) => [await wf.start(id, u, ip), "Work started."],
  submit: async (id, b, u, ip) => [await wf.submit(id, u, ip), "Submitted to QC."],
  approve: async (id, b, u, ip) => [await wf.approve(id, u, text(b.comments), ip), "Output approved. The order is ready for delivery."],
  reject: async (id, b, u, ip) => [await wf.reject(id, u, text(b.reason), ip), "Revision requested. The editor has been notified."],
  resume: async (id, b, u, ip) => [await wf.resume(id, u, ip), "Rework started."],
  deliver: async (id, b, u, ip) => [await wf.deliver(id, u, text(b.deliveryReference), text(b.notes), ip), "Delivery recorded."],
  cancel: async (id, b, u, ip) => [await wf.cancel(id, u, text(b.reason), ip), "Order cancelled."],
  due: async (id, b, u, ip) => [await wf.overrideDue(id, localToUtc(text(b.dueAt)), u, text(b.reason), ip), "Due time updated."],
};

export const POST = route(async ({ user, params, body, ip }) => {
  const id = idParam(params.id);
  const run = ACTIONS[params.action];
  if (!run) throw new HttpError(404, "Unknown action.");
  for (const v of Object.values(body)) {
    if (v !== null && typeof v === "object") throw new HttpError(422, "The request has an invalid format.");
  }
  const [order, message] = await run(id, body, user, ip);
  return { id: order.id, status: order.status, message };
}, { access: STAFF });
