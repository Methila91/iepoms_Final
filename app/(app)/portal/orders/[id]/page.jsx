"use client";
// One of my orders (client) — GET /api/portal/orders/{id}; revision request → POST …/revision;
// answer a new price → POST …/price-proposal {action: accept | decline}.
import Link from "next/link";
import { use, useState } from "react";
import toast from "react-hot-toast";
import { ExternalLink } from "lucide-react";
import { api } from "@/lib/client/api";
import { useApi, useSubmit } from "@/lib/client/hooks";
import { dt, money } from "@/lib/client/format";
import { PageHeader, Loading, ErrorBox, ClientStatusBadge, Field, Empty, Stars } from "@/components/ui";
import { SmartImage } from "@/components/Effects";
import { UploadZone } from "@/components/Uploader";
import { isPicture } from "@/lib/images";
import { PriceProposal, PriceHistory } from "@/components/PriceChanges";

const STAGES = [["received", "Received"], ["production", "In production"], ["quality", "Quality check"], ["delivered", "Delivered"]];

function FileList({ files }) {
  if (!files.length) return <Empty>No files.</Empty>;
  const pictures = files.filter((f) => isPicture(f.url));
  const links = files.filter((f) => !isPicture(f.url));
  return (
    <div className="p-4">
      {pictures.length > 0 && (
        <div className="mb-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
          {pictures.map((f, i) => (
            <a key={i} href={f.url} target="_blank" rel="noreferrer noopener" title={f.name} className="overflow-hidden rounded-xl border border-mint-200 bg-white">
              <SmartImage src={f.url} alt={f.name} className="aspect-square w-full object-cover" />
              <div className="truncate px-1.5 py-1 text-[11px]">{f.name}</div>
            </a>
          ))}
        </div>
      )}
      <ul className="text-sm">{links.map((f, i) => (
        <li key={i} className="py-1"><a href={f.url} target="_blank" rel="noreferrer noopener" className="link inline-flex items-center gap-1">{f.name} <ExternalLink size={12} /></a> <span className="text-xs muted">{f.format}</span></li>
      ))}</ul>
    </div>
  );
}

export default function PortalOrderPage({ params }) {
  const { id } = use(params);
  const { data, error, loading, reload } = useApi(`/api/portal/orders/${id}`);
  const [reason, setReason] = useState("");
  const [declining, setDeclining] = useState(null); // note while declining a new price
  const [rv, setRv] = useState(null); // { rating, comment } while the client is writing a review
  const { submit: submitReview, errors: reviewErrors, busy: reviewBusy } = useSubmit();
  const { submit, errors, busy } = useSubmit();

  if (loading && !data) return <Loading />;
  if (error) return <ErrorBox error={error} />;
  const o = data.order;
  const stageIndex = STAGES.findIndex(([s]) => s === o.stage);

  const review = rv || (data.review ? { rating: data.review.rating, comment: data.review.comment || "" } : { rating: 0, comment: "" });
  const onReview = submitReview(async () => {
    const r = await api(`/api/portal/orders/${o.id}/review`, { method: "POST", body: review });
    toast.success(r.message);
    setRv(null);
    reload();
  });

  const pendingPrice = (data.priceChanges || []).find((c) => c.status === "pending");
  const answerPrice = async (action, note) => {
    try {
      const r = await api(`/api/portal/orders/${o.id}/price-proposal`, { method: "POST", body: { action, note } });
      toast.success(r.message);
      setDeclining(null);
      reload();
    } catch (e) { toast.error(e.message); }
  };

  const onRevision = submit(async () => {
    const r = await api(`/api/portal/orders/${o.id}/revision`, { method: "POST", body: { reason } });
    toast.success(r.message);
    setReason("");
    reload();
  });

  return (
    <>
      <PageHeader title={o.orderCode} sub={o.title}><Link href="/portal" className="btn-outline">Back to my orders</Link></PageHeader>
      {o.confirmation === "pending" && o.stage === "received" && <div className="mb-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm"><b>Waiting for confirmation.</b> We are checking your order and will confirm it shortly. You will get a notification.</div>}
      {o.confirmation === "declined" && <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm"><b>We could not take this order.</b> {o.declineReason}</div>}
      {pendingPrice && !o.isFinal && (
        <PriceProposal change={pendingPrice} title="We propose a new price for this order:">
          {declining === null ? (
            <><button className="btn-outline" onClick={() => setDeclining("")}>Decline</button><button className="btn-primary" onClick={() => answerPrice("accept")}>Accept new price</button></>
          ) : (
            <div className="flex w-full flex-wrap items-center gap-2">
              <input className="input flex-1" aria-label="Note for the company (optional)" placeholder="Note for the company (optional)" maxLength={500} value={declining} onChange={(e) => setDeclining(e.target.value)} />
              <button className="btn-outline" onClick={() => setDeclining(null)}>Back</button><button className="btn-danger" onClick={() => answerPrice("decline", declining)}>Decline new price</button>
            </div>
          )}
        </PriceProposal>
      )}
      {o.stage !== "cancelled" ? (
        <div className="card mb-5 p-5">
          <ol className="grid grid-cols-4 gap-2">
            {STAGES.map(([s, label], i) => (
              <li key={s} className="text-center">
                <div className={`mx-auto mb-1 flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${i <= stageIndex ? "bg-brand text-white" : "bg-slate-200 text-slate-500"}`}>{i + 1}</div>
                <div className={`text-xs ${i === stageIndex ? "font-semibold text-brand" : "muted"}`}>{label}</div>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-center text-sm">Status: <ClientStatusBadge order={o} />{!o.isFinal && <> · Expected delivery <b>{dt(o.dueAt)}</b></>}</p>
        </div>
      ) : o.confirmation !== "declined" && <div className="mb-5 rounded-lg border border-slate-300 bg-slate-50 p-4 text-sm">This order was cancelled. Please contact us if you have questions.</div>}

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          {data.delivery && (
            <div className="card border-emerald-300">
              <div className="card-head bg-emerald-50">Delivered {dt(data.delivery.deliveredAt)}</div>
              <div className="px-5 pt-3 text-sm break-all">Reference: {data.delivery.reference}{data.delivery.notes && <p className="mt-1 muted">{data.delivery.notes}</p>}</div>
              <FileList files={data.deliveredFiles} />
            </div>
          )}
          <div className="card">
            <div className="card-head">Services <span className="text-sm">Total <b>{money(o.totalAmount)}</b></span></div>
            <table className="table"><tbody>{data.items.map((i, n) => <tr key={n}><td>{i.service}{i.instructions && <div className="text-xs muted">{i.instructions}</div>}</td><td>{i.quantity} × {money(i.unitPrice)}</td><td className="text-right">{money(i.lineTotal)}</td></tr>)}</tbody></table>
          </div>
          <PriceHistory list={data.priceChanges} />
          {o.instructions && <div className="card"><div className="card-head">Your instructions</div><p className="whitespace-pre-wrap p-5 text-sm">{o.instructions}</p></div>}
          <div className="card">
            <div className="card-head">Your photos and links</div>
            <FileList files={data.sourceFiles} />
            {data.canUpload && <div className="border-t border-mint-200 p-4"><UploadZone endpoint={`/api/portal/orders/${o.id}/upload`} onDone={reload} small label="Add more photos from your computer or phone" /></div>}
          </div>
          {data.canReview && (
            <form onSubmit={onReview} className="card p-5" noValidate>
              <h2 className="mb-1 font-semibold">{data.review ? "Your review" : "How did we do?"}</h2>
              <p className="mb-3 text-sm muted">Rate this order. Your first name, company name, stars and comment can be shown on our website.</p>
              <Stars value={review.rating} onChange={(n) => setRv({ ...review, rating: n })} />
              {reviewErrors.rating && <div className="field-error">{reviewErrors.rating[0]}</div>}
              <Field label="Comment (optional)" name="comment" errors={reviewErrors} className="mt-3">
                <textarea id="comment" rows={3} className="input" maxLength={1000} value={review.comment} onChange={(e) => setRv({ ...review, comment: e.target.value })} />
              </Field>
              <button className="btn-primary mt-3" disabled={reviewBusy || !review.rating}>{reviewBusy ? "Saving…" : data.review ? "Update review" : "Send review"}</button>
            </form>
          )}
          {data.canRevise && (
            <form onSubmit={onRevision} className="card p-5" noValidate>
              <h2 className="mb-1 font-semibold">Need changes?</h2>
              <p className="mb-3 text-sm muted">You can ask for a revision up to {data.reviseDays} days after delivery.</p>
              <Field label="What should we change? *" name="reason" errors={errors} help="At least 10 characters."><textarea id="reason" rows={4} className="input" maxLength={2000} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
              <button className="btn-primary mt-3" disabled={busy}>{busy ? "Sending…" : "Request revision"}</button>
            </form>
          )}
        </div>
        <div className="space-y-5">
          <div className="card">
            <div className="card-head">Updates</div>
            <ol className="p-5">{data.updates.map((u, i) => (
              <li key={i} className="relative border-l-2 border-slate-200 pb-3 pl-4 last:pb-0"><span className="absolute -left-[7px] top-1 h-3 w-3 rounded-full bg-brand" /><div className="text-sm font-medium">{u.label}</div><div className="text-xs muted">{dt(u.at)}</div></li>
            ))}</ol>
          </div>
          {data.myRevisions.length > 0 && (
            <div className="card"><div className="card-head">Your revision requests</div>
              <ul className="p-4 text-sm">{data.myRevisions.map((r, i) => <li key={i} className="border-b border-slate-100 py-2 last:border-0"><div className="whitespace-pre-wrap">{r.reason}</div><div className="text-xs muted">{dt(r.requestedAt)}</div></li>)}</ul>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
