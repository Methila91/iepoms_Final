"use client";
// One dialog for every workflow step that needs extra input. Used by the order page, the board and My Tasks.
//   const wf = useWorkflow(reload);
//   wf.run(order, "approve")            → opens the dialog if the step needs input, otherwise runs at once
//   {wf.dialog}                         → render it somewhere on the page
// Every step calls POST /api/orders/{id}/{action}; the backend checks role, status and rules again.
import { useState } from "react";
import toast from "react-hot-toast";
import { api } from "@/lib/client/api";
import { useSubmit } from "@/lib/client/hooks";
import { dtInput } from "@/lib/client/format";
import { Modal, Field } from "@/components/ui";

const STEPS = {
  confirm: { title: "Confirm client order", button: "Confirm order", style: "btn-success", confirm: "Confirm this order? The client is told at once. Unless the due time was set by hand, the expected delivery is counted from now. Next, assign an editor." },
  decline: { title: "Decline client order", button: "Decline order", needs: "reason", style: "btn-danger" },
  assign: { title: "Assign an editor", button: "Assign", needs: "editor" },
  reassign: { title: "Reassign to another editor", button: "Reassign", needs: "editor" },
  start: { title: "Start work", button: "Start work" },
  submit: { title: "Submit to QC", button: "Submit to QC", confirm: "Submit this round to QC? Make sure the output file links are added." },
  resume: { title: "Start rework", button: "Start rework" },
  approve: { title: "Approve output", button: "Approve", needs: "comment", style: "btn-success" },
  reject: { title: "Request a revision", button: "Send back to editor", needs: "reason", style: "btn-danger" },
  deliver: { title: "Record delivery", button: "Mark delivered", needs: "reference", style: "btn-success" },
  cancel: { title: "Cancel order", button: "Cancel order", needs: "reason", style: "btn-danger" },
  due: { title: "Change due time", button: "Save due time", needs: "due" },
};

export const STEP_LABELS = Object.fromEntries(Object.entries(STEPS).map(([k, v]) => [k, v.button]));

export function useWorkflow(onDone, editors = []) {
  const [state, setState] = useState(null); // { order, action }
  const [form, setForm] = useState({});
  const { submit, errors, busy, setErrors } = useSubmit();

  const send = async (order, action, body) => {
    const r = await api(`/api/orders/${order.id}/${action}`, { method: "POST", body });
    toast.success(`${order.orderCode}: ${r.message}`);
    setState(null);
    if (onDone) await onDone(r);
  };

  const run = async (order, action) => {
    const step = STEPS[action];
    if (!step) return;
    if (!step.needs && !step.confirm) {
      try { await send(order, action, {}); } catch (e) { toast.error(e.message); if (onDone) onDone(); }
      return;
    }
    setErrors({});
    setForm(action === "due" ? { dueAt: dtInput(order.dueAt), reason: "" } : { editorId: "", comments: "", reason: "", deliveryReference: "", notes: "" });
    setState({ order, action });
  };

  const close = () => setState(null);
  const step = state && STEPS[state.action];
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const dialog = (
    <Modal title={step ? `${step.title} · ${state.order.orderCode}` : ""} open={!!state} onClose={close}>
      {state && (
        <form onSubmit={submit(() => send(state.order, state.action, form))} noValidate>
          {step.confirm && <p className="mb-4 text-sm">{step.confirm}</p>}
          {step.needs === "editor" && (
            <Field label="Editor" name="editorId" errors={errors} className="mb-4">
              <select id="editorId" className="input" value={form.editorId} onChange={set("editorId")} required>
                <option value="">Choose an editor…</option>
                {editors.filter((e) => !state.order.editor || e.id !== state.order.editor.id).map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
            </Field>
          )}
          {step.needs === "comment" && (
            <Field label="Comments (optional)" name="comments" errors={errors} className="mb-4">
              <textarea id="comments" className="input" rows={3} value={form.comments} onChange={set("comments")} maxLength={2000} />
            </Field>
          )}
          {step.needs === "reason" && (
            <Field label={state.action === "reject" ? "What must the editor fix? *" : state.action === "decline" ? "Why can we not take this order? (the client sees this) *" : "Reason for cancelling *"} name="reason" errors={errors} help="At least 10 characters." className="mb-4">
              <textarea id="reason" className="input" rows={4} value={form.reason} onChange={set("reason")} maxLength={2000} />
            </Field>
          )}
          {step.needs === "reference" && (
            <>
              <Field label="Delivery reference *" name="deliveryReference" errors={errors} help="For example the download link or the email subject used to deliver." className="mb-4">
                <input id="deliveryReference" className="input" value={form.deliveryReference} onChange={set("deliveryReference")} maxLength={255} />
              </Field>
              <Field label="Notes (optional)" name="notes" errors={errors} className="mb-4">
                <textarea id="notes" className="input" rows={3} value={form.notes} onChange={set("notes")} maxLength={2000} />
              </Field>
            </>
          )}
          {step.needs === "due" && (
            <>
              <Field label="New due time (Bangladesh time) *" name="dueAt" errors={errors} className="mb-4">
                <input id="dueAt" type="datetime-local" className="input" value={form.dueAt} onChange={set("dueAt")} />
              </Field>
              <Field label="Reason *" name="reason" errors={errors} help="At least 10 characters." className="mb-4">
                <textarea id="reason" className="input" rows={3} value={form.reason} onChange={set("reason")} maxLength={2000} />
              </Field>
            </>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-outline" onClick={close}>Back</button>
            <button className={step.style || "btn-primary"} disabled={busy}>{busy ? "Saving…" : step.button}</button>
          </div>
        </form>
      )}
    </Modal>
  );

  return { run, dialog };
}
