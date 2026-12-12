"use client";
// Order page — GET /api/orders/{id} returns the order, its history and "can" (which buttons this user may use).
// Buttons call the backend; the page reloads itself and also updates live when someone else changes the order.
import Link from "next/link";
import { use, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { ExternalLink, Trash2 } from "lucide-react";
import { api } from "@/lib/client/api";
import { useApi, useSubmit } from "@/lib/client/hooks";
import { dt, money, relTime } from "@/lib/client/format";
import { actionLabel, detailText } from "@/lib/client/actions";
import { PageHeader, Loading, ErrorBox, StatusBadge, PriorityBadge, DueCell, Field, Empty, Options, Modal, Stars } from "@/components/ui";
import { useWorkflow } from "@/components/WorkflowDialog";
import { SmartImage } from "@/components/Effects";
import { UploadZone } from "@/components/Uploader";
import { isPicture } from "@/lib/images";
import { PriceProposal, PriceHistory } from "@/components/PriceChanges";

const FORMATS = ["JPG", "PNG", "PSD", "TIFF", "RAW", "OTHER"];

function Row({ label, children }) {
  return <div className="flex justify-between gap-4 border-b border-slate-100 py-2 text-sm last:border-0"><span className="muted">{label}</span><span className="text-right">{children}</span></div>;
}

function AddFile({ orderId, kind, onDone }) {
  const [f, setF] = useState({ url: "", originalName: "", fileFormat: "JPG", sizeMb: "" });
  const { submit, errors, busy } = useSubmit();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const onSubmit = submit(async () => {
    const r = await api(`/api/orders/${orderId}/files`, { method: "POST", body: f });
    toast.success(r.message);
    setF({ url: "", originalName: "", fileFormat: "JPG", sizeMb: "" });
    onDone();
  });
  return (
    <form onSubmit={onSubmit} className="grid gap-3 border-t border-slate-200 p-4 md:grid-cols-6" noValidate>
      <div className="md:col-span-6 text-sm font-semibold">Add {kind === "output" ? "an output" : "a source"} file link (Google Drive, Dropbox, WeTransfer…)</div>
      <Field label="Link (https) *" name="url" errors={errors} className="md:col-span-2"><input id="url" className="input" value={f.url} onChange={set("url")} placeholder="https://…" /></Field>
      <Field label="File name *" name="originalName" errors={errors} className="md:col-span-2"><input id="originalName" className="input" value={f.originalName} onChange={set("originalName")} /></Field>
      <Field label="Format" name="fileFormat" errors={errors}><select id="fileFormat" className="input" value={f.fileFormat} onChange={set("fileFormat")}><Options list={FORMATS} /></select></Field>
      <Field label="Size (MB)" name="sizeMb" errors={errors}><input id="sizeMb" type="number" min="0" step="0.1" className="input" value={f.sizeMb} onChange={set("sizeMb")} /></Field>
      <div className="md:col-span-6 flex justify-end"><button className="btn-primary" disabled={busy}>{busy ? "Adding…" : "Add link"}</button></div>
    </form>
  );
}

export default function OrderPage({ params }) {
  const { id } = use(params);
  const { data, error, loading, reload } = useApi(`/api/orders/${id}`);
  const wf = useWorkflow(reload, data ? data.editors : []);
  const [removing, setRemoving] = useState(null);
  const [pricing, setPricing] = useState(null); // { [itemId]: "1.25" } while the price dialog is open
  const [deleting, setDeleting] = useState(false);
  const [priceReason, setPriceReason] = useState("");
  const [recording, setRecording] = useState(null); // note text while "Record client's agreement" is open
  const [confirmCode, setConfirmCode] = useState("");
  const router = useRouter();
  const { submit: submitPrices, errors: priceErrors, busy: priceBusy } = useSubmit();

  if (loading && !data) return <Loading />;
  if (error) return <ErrorBox error={error} />;
  const { order: o, can } = data;

  const removeFile = async () => {
    try {
      const r = await api(`/api/orders/${o.id}/files/${removing.id}`, { method: "DELETE" });
      toast.success(r.message);
      setRemoving(null);
      reload();
    } catch (e) { toast.error(e.message); }
  };

  const savePrices = submitPrices(async () => {
    const r = await api(`/api/orders/${o.id}/prices`, { method: "POST", body: { reason: priceReason, prices: Object.entries(pricing).map(([id, unitPrice]) => ({ id, unitPrice })) } });
    if (r.mode === "pending") toast(r.message, { icon: "⏳", duration: 8000 }); else toast.success(r.message);
    setPriceReason("");
    setPricing(null);
    reload();
  });
  const pendingPrice = (data.priceChanges || []).find((c) => c.status === "pending");
  const answerProposal = async (action, note) => {
    try {
      const r = await api(`/api/orders/${o.id}/price-proposal`, { method: "POST", body: { action, note } });
      toast.success(r.message);
      setRecording(null);
      reload();
    } catch (e) { toast.error(e.message); }
  };
  const removeOrder = async () => {
    try {
      const r = await api(`/api/orders/${o.id}`, { method: "DELETE" });
      toast.success(r.message);
      router.replace("/orders");
    } catch (e) { toast.error(e.message); }
  };

  const buttons = [
    can.confirm && ["confirm", "Confirm order", "btn-success"],
    can.confirm && ["decline", "Decline", "btn-outline !text-rose-600"],
    can.start && ["start", "Start work", "btn-primary"],
    can.resume && ["resume", "Start rework", "btn-primary"],
    can.submit && ["submit", "Submit to QC", "btn-primary"],
    can.review && ["approve", "Approve", "btn-success"],
    can.review && ["reject", "Request revision", "btn-danger"],
    can.assign && ["assign", "Assign editor", "btn-primary"],
    can.deliver && ["deliver", "Mark delivered", "btn-success"],
    can.reassign && ["reassign", "Reassign", "btn-outline"],
    can.overrideDue && ["due", "Change due time", "btn-outline"],
    can.cancel && ["cancel", "Cancel order", "btn-outline !text-red-600"],
  ].filter(Boolean);

  const rounds = [...new Set(data.files.map((f) => f.roundNo))].sort((a, b) => a - b);
  const outputCount = data.files.filter((f) => f.kind === "output" && f.roundNo === o.round).length;

  return (
    <>
      <PageHeader title={o.orderCode} sub={`${o.title} · ${o.client ? o.client.name : ""}`}>
        {can.edit && <Link href={`/orders/${o.id}/edit`} className="btn-outline">Edit</Link>}
        {can.remove && <button className="btn-outline !text-rose-600" onClick={() => { setConfirmCode(""); setDeleting(true); }}>Remove order</button>}
        {buttons.map(([action, label, style]) => <button key={action} className={style} onClick={() => wf.run(o, action)}>{label}</button>)}
      </PageHeader>

      {o.confirmation === "pending" && o.status === "new" && <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm"><b>Waiting for confirmation.</b> The client placed this order online. Check the services and links, then confirm it (or decline it with a reason). An editor can be assigned after confirming.</div>}
      {o.confirmation === "declined" && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm"><b>Declined.</b> {o.declineReason}</div>}
      {can.selfReviewBlocked && <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm">You edited this order earlier, so another QC reviewer must review it.</div>}
      {can.submit && outputCount === 0 && <div className="mb-4 rounded-lg border border-sky-300 bg-sky-50 p-3 text-sm">Add at least one output file link for round {o.round} below before submitting to QC.</div>}

      {pendingPrice && (
        <PriceProposal change={pendingPrice} title={o.isFinal ? "Price proposal not answered before the order closed (price kept):" : "Price proposal waiting for the client:"}>
          {can.changePrices && <><button className="btn-outline" onClick={() => answerProposal("withdraw")}>Withdraw proposal</button><button className="btn-primary" onClick={() => setRecording("")}>Record client&apos;s agreement</button></>}
        </PriceProposal>
      )}
      <div className="grid gap-5 xl:grid-cols-3">
        <div className="space-y-5 xl:col-span-2">
          <div className="card">
            <div className="card-head">Services <span className="flex items-center gap-3 text-sm">Total <b>{money(o.totalAmount)}</b>{can.changePrices && !pendingPrice && <button className="btn-outline !py-1" onClick={() => setPricing(Object.fromEntries(data.items.map((i) => [i.id, i.unitPrice.toFixed(2)])))}>Change prices</button>}{o.isFinal && <span className="text-xs muted">price locked</span>}</span></div>
            <div className="overflow-x-auto"><table className="table">
              <thead><tr><th>Service</th><th>Images</th><th>Price</th><th className="text-right">Line total</th></tr></thead>
              <tbody>{data.items.map((i) => (
                <tr key={i.id}><td>{i.serviceName}{i.instructions && <div className="text-xs muted">{i.instructions}</div>}</td><td>{i.quantity}</td><td>{money(i.unitPrice)}</td><td className="text-right">{money(i.lineTotal)}</td></tr>
              ))}</tbody>
            </table></div>
          </div>

          <PriceHistory list={data.priceChanges} />

          {o.instructions && <div className="card"><div className="card-head">Instructions</div><p className="whitespace-pre-wrap p-5 text-sm">{o.instructions}</p></div>}

          <div className="card">
            <div className="card-head">Files and pictures <span className="text-xs font-normal muted">Uploaded pictures and links</span></div>
            {!data.files.length ? <Empty>No file links yet.</Empty> : rounds.map((r) => (
              <div key={r}>
                <div className="bg-page px-5 py-1.5 text-xs font-semibold muted">Round {r}</div>
                <table className="table"><tbody>
                  {data.files.filter((f) => f.roundNo === r).map((f) => (
                    <tr key={f.id}>
                      <td><div className="flex items-center gap-3">
                        {isPicture(f.url) && <a href={f.url} target="_blank" rel="noreferrer noopener" className="shrink-0"><SmartImage src={f.url} alt={f.originalName} className="h-14 w-14 rounded-lg object-cover" /></a>}
                        <div><span className={`mr-2 rounded px-1.5 py-0.5 text-[10px] font-bold ${f.kind === "output" ? "bg-emerald-100 text-emerald-800" : "bg-sky-100 text-sky-800"}`}>{f.kind === "output" ? "OUTPUT" : "SOURCE"}</span>
                        <a href={f.url} target="_blank" rel="noreferrer noopener" className="link inline-flex items-center gap-1">{f.originalName} <ExternalLink size={12} /></a>
                        {f.url.startsWith("/api/media/") && <div className="text-[10px] muted">uploaded picture</div>}</div>
                      </div></td>
                      <td className="text-xs muted">{f.fileFormat}{f.sizeBytes ? ` · ${(f.sizeBytes / 1048576).toFixed(1)} MB` : ""}</td>
                      <td className="text-xs muted">{f.addedByName} · {relTime(f.createdAt)}</td>
                      <td className="text-right">{can.removeFile && <button className="text-red-600" onClick={() => setRemoving(f)} aria-label={`Remove ${f.originalName}`}><Trash2 size={15} /></button>}</td>
                    </tr>
                  ))}
                </tbody></table>
              </div>
            ))}
            {(can.addOutput || can.addSource) && (
              <div className="border-t border-mint-200 p-4">
                <div className="mb-2 text-sm font-semibold">Upload {can.addOutput ? "edited (output)" : "source"} photos from this computer – round {o.round}</div>
                <UploadZone endpoint={`/api/orders/${o.id}/files/upload`} onDone={reload} small label="Drop photos here or click to choose" />
              </div>
            )}
            {can.addOutput && <AddFile orderId={o.id} kind="output" onDone={reload} />}
            {!can.addOutput && can.addSource && <AddFile orderId={o.id} kind="source" onDone={reload} />}
          </div>

          {(data.revisions.length > 0 || data.reviews.length > 0) && (
            <div className="card">
              <div className="card-head">QC reviews and revisions</div>
              <table className="table"><tbody>
                {data.reviews.map((r, i) => (
                  <tr key={`q${i}`}><td className="whitespace-nowrap">Round {r.roundNo}</td><td>{r.decision === "approved" ? <b className="text-emerald-700">Approved</b> : <b className="text-orange-700">Revision required</b>} by {r.reviewerName}{r.comments && <div className="text-sm muted whitespace-pre-wrap">{r.comments}</div>}</td><td className="text-xs muted whitespace-nowrap">{dt(r.reviewedAt)}</td></tr>
                ))}
                {data.revisions.filter((r) => r.source === "client").map((r, i) => (
                  <tr key={`c${i}`}><td className="whitespace-nowrap">Round {r.roundNo}</td><td><b className="text-orange-700">Client revision</b> by {r.requestedByName}<div className="text-sm muted whitespace-pre-wrap">{r.reason}</div></td><td className="text-xs muted whitespace-nowrap">{dt(r.requestedAt)}</td></tr>
                ))}
              </tbody></table>
            </div>
          )}

          <div className="card">
            <div className="card-head">Timeline (audit log)</div>
            <ol className="p-5">
              {data.timeline.map((t) => (
                <li key={t.id} className="relative border-l-2 border-slate-200 pb-4 pl-4 last:pb-0">
                  <span className="absolute -left-[7px] top-1 h-3 w-3 rounded-full bg-brand" />
                  <div className="text-sm"><b>{actionLabel(t.action)}</b> · {t.actorName}</div>
                  {detailText(t.details) && <div className="text-xs muted">{detailText(t.details)}</div>}
                  <div className="text-xs muted">{dt(t.createdAt)}</div>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <div className="space-y-5">
          <div className="card p-5">
            <div className="mb-3 flex flex-wrap items-center gap-2"><StatusBadge status={o.status} /><PriorityBadge priority={o.priority} />{o.revisionCount > 0 && <span className="text-xs muted">Round {o.round}</span>}</div>
            <Row label="Client">{o.client ? <Link className="link" href={`/clients/${o.client.id}`}>{o.client.name}</Link> : "—"}</Row>
            <Row label="Editor">{o.editor ? o.editor.name : "Not assigned"}</Row>
            <Row label="Received">{dt(o.receivedAt)}</Row>
            <Row label="Due"><DueCell o={o} />{o.dueOverridden && <div className="text-xs muted">changed manually</div>}</Row>
            {o.deliveredAt && <Row label="Delivered">{dt(o.deliveredAt)}</Row>}
            <Row label="Return format">{o.returnFormat}</Row>
            <Row label="Source">{o.source === "portal" ? "Client portal" : "Entered by staff"}</Row>
            <Row label="Created by">{o.createdBy || "—"}</Row>
          </div>
          {data.review && (
            <div className="card p-5">
              <div className="mb-1 flex items-center justify-between"><b>Client review</b>{!data.review.isPublished && <span className="chip !py-0.5">Hidden on website</span>}</div>
              <Stars value={data.review.rating} />
              {data.review.comment && <p className="mt-2 whitespace-pre-wrap text-sm">“{data.review.comment}”</p>}
              <div className="mt-1 text-xs muted">{data.review.by} · {dt(data.review.updatedAt)}</div>
            </div>
          )}
          {data.assignments.length > 0 && (
            <div className="card">
              <div className="card-head">Assignment history</div>
              <ul className="p-4 text-sm">{data.assignments.map((a) => (
                <li key={a.id} className="border-b border-slate-100 py-1.5 last:border-0"><b>{a.editorName}</b> <span className="muted">by {a.assignedByName}</span><div className="text-xs muted">{dt(a.assignedAt)}{a.endedAt ? ` → ${dt(a.endedAt)}` : " · current"}</div></li>
              ))}</ul>
            </div>
          )}
          {data.deliveries.length > 0 && (
            <div className="card">
              <div className="card-head">Deliveries</div>
              <ul className="p-4 text-sm">{data.deliveries.map((d, i) => (
                <li key={i} className="border-b border-slate-100 py-1.5 last:border-0">Round {d.roundNo}: <span className="break-all">{d.reference}</span><div className="text-xs muted">{d.deliveredByName} · {dt(d.deliveredAt)}</div>{d.notes && <div className="text-xs">{d.notes}</div>}</li>
              ))}</ul>
            </div>
          )}
        </div>
      </div>

      <Modal title="Remove file link" open={!!removing} onClose={() => setRemoving(null)}>
        {removing && (
          <>
            <p className="text-sm">Remove <b>{removing.originalName}</b> from this order? {removing.url.startsWith("/api/media/") ? "The uploaded picture is deleted from the server. " : ""}The removal is recorded in the audit log.</p>
            <div className="mt-4 flex justify-end gap-2"><button className="btn-outline" onClick={() => setRemoving(null)}>Back</button><button className="btn-danger" onClick={removeFile}>Remove</button></div>
          </>
        )}
      </Modal>
      <Modal title={`Change prices · ${o.orderCode}`} open={!!pricing} onClose={() => setPricing(null)}>
        {pricing && (
          <form onSubmit={savePrices} noValidate>
            <p className="mb-3 text-sm muted">Price per image in USD. {o.confirmation === "confirmed" ? "This order is confirmed, so the price is agreed: a lower total applies at once; a higher total is sent to the client as a proposal and the old price stays until they accept." : "The order is not confirmed yet, so the change applies at once."} The client is notified either way.</p>
            <table className="table">
              <thead><tr><th>Service</th><th>Images</th><th className="w-36">Price / image</th></tr></thead>
              <tbody>{data.items.map((i) => (
                <tr key={i.id}><td>{i.serviceName}</td><td>{i.quantity}</td>
                  <td><input type="number" min="0" step="0.01" className="input" aria-label={`Price for ${i.serviceName}`} value={pricing[i.id]} onChange={(e) => setPricing({ ...pricing, [i.id]: e.target.value })} /></td></tr>
              ))}</tbody>
            </table>
            {priceErrors.prices && <div className="field-error">{priceErrors.prices[0]}</div>}
            <Field label={`Reason for the client${o.confirmation === "confirmed" ? " *" : ""}`} name="reason" errors={priceErrors} className="mt-3"><input id="reason" className="input" maxLength={500} placeholder="e.g. Extra retouching on 20 images, as discussed" value={priceReason} onChange={(e) => setPriceReason(e.target.value)} /></Field>
            <div className="mt-3 text-right text-sm">New total: <b>{money(data.items.reduce((sum, i) => sum + (Number(pricing[i.id]) || 0) * i.quantity, 0))}</b></div>
            <div className="mt-4 flex justify-end gap-2"><button type="button" className="btn-outline" onClick={() => setPricing(null)}>Cancel</button><button className="btn-primary" disabled={priceBusy}>{priceBusy ? "Saving…" : "Save prices"}</button></div>
          </form>
        )}
      </Modal>
      <Modal title="Record client's agreement" open={recording !== null} onClose={() => setRecording(null)}>
        <p className="mb-3 text-sm">Use this only when the client agreed to the new price outside the portal. Write how and when they agreed; it is kept in the audit log.</p>
        <input className="input" aria-label="How the client agreed" placeholder='e.g. "Agreed by email on 12 Dec"' value={recording || ""} onChange={(e) => setRecording(e.target.value)} />
        <div className="mt-4 flex justify-end gap-2"><button className="btn-outline" onClick={() => setRecording(null)}>Back</button><button className="btn-primary" onClick={() => answerProposal("record", recording)}>Record agreement</button></div>
      </Modal>
      <Modal title={`Remove order ${o.orderCode}`} open={deleting} onClose={() => setDeleting(false)}>
        <p className="text-sm">This deletes the order with its services, files, reviews and deliveries. It cannot be undone. The audit log keeps a record that it was removed.</p>
        <label className="label mt-4" htmlFor="confirmCode">Type <b>{o.orderCode}</b> to confirm</label>
        <input id="confirmCode" className="input" value={confirmCode} onChange={(e) => setConfirmCode(e.target.value)} autoComplete="off" />
        <div className="mt-4 flex justify-end gap-2"><button className="btn-outline" onClick={() => setDeleting(false)}>Back</button><button className="btn-danger" disabled={confirmCode.trim() !== o.orderCode} onClick={removeOrder}>Remove order</button></div>
      </Modal>
      {wf.dialog}
    </>
  );
}
