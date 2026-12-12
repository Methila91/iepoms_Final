"use client";
// Small building blocks used on many screens.
import Link from "next/link";
import { useEffect } from "react";
import { STATUS_LABELS, dtShort, relTime } from "@/lib/client/format";

const STATUS_STYLE = {
  new: "bg-slate-100 text-slate-700",
  assigned: "bg-sky-100 text-sky-800",
  in_progress: "bg-indigo-100 text-indigo-800",
  in_qc: "bg-amber-100 text-amber-800",
  revision_required: "bg-orange-100 text-orange-800",
  approved: "bg-teal-100 text-teal-800",
  delivered: "bg-emerald-100 text-emerald-800",
  cancelled: "bg-zinc-200 text-zinc-600",
};

export function StatusBadge({ status }) {
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[status] || STATUS_STYLE.new}`}>{STATUS_LABELS[status] || status}</span>;
}

export function PriorityBadge({ priority }) {
  const style = priority === "urgent" ? "bg-red-600 text-white" : priority === "high" ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-600";
  return <span className={`inline-block rounded px-2 py-0.5 text-xs font-semibold ${style}`}>{priority.charAt(0).toUpperCase() + priority.slice(1)}</span>;
}

const STAGE_STYLE = { received: "bg-slate-100 text-slate-700", production: "bg-indigo-100 text-indigo-800", quality: "bg-amber-100 text-amber-800", delivered: "bg-emerald-100 text-emerald-800", cancelled: "bg-zinc-200 text-zinc-600" };

export function ClientStatusBadge({ order }) {
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${STAGE_STYLE[order.stage] || STAGE_STYLE.received}`}>{order.statusLabel}</span>;
}

/** Due time with "Overdue" / "Due soon" written out (never colour alone). */
export function DueCell({ o }) {
  let note = null;
  if (o.overdue) note = <div className="text-xs font-semibold text-red-600">Overdue · {relTime(o.dueAt)}</div>;
  else if (o.dueSoon) note = <div className="text-xs font-semibold text-amber-600">Due soon · {relTime(o.dueAt)}</div>;
  else if (o.status === "delivered") note = <div className={`text-xs ${o.isOnTime ? "text-emerald-600" : "text-red-600"}`}>{o.isOnTime ? "Delivered on time" : "Delivered late"}</div>;
  else if (o.status !== "cancelled") note = <div className="text-xs muted">{relTime(o.dueAt)}</div>;
  return <div><span className="whitespace-nowrap">{dtShort(o.dueAt)}</span>{note}</div>;
}

export function PageHeader({ title, children, sub }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold text-ink">{title}</h1>
        {sub && <p className="muted text-sm mt-1">{sub}</p>}
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

export function StatCard({ label, value, note, href, tone }) {
  const tones = { danger: "border-l-4 border-l-red-500", success: "border-l-4 border-l-emerald-500", brand: "border-l-4 border-l-brand" };
  const body = (
    <div className={`card p-4 h-full ${tones[tone] || ""} ${href ? "hover:shadow-md transition" : ""}`}>
      <div className="text-xs font-semibold uppercase tracking-wide muted">{label}</div>
      <div className="text-3xl font-bold mt-1">{value}</div>
      {note && <div className="text-xs muted mt-1">{note}</div>}
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

export function Empty({ children }) {
  return <div className="px-5 py-10 text-center muted text-sm">{children}</div>;
}

export function Loading({ text = "Loading…" }) {
  return <div className="py-16 text-center muted text-sm" role="status">{text}</div>;
}

export function ErrorBox({ error }) {
  return (
    <div className="card p-8 text-center">
      <div className="text-4xl font-bold text-brand">{error.status || "!"}</div>
      <p className="mt-2 font-semibold">{error.status === 404 ? "Not found" : error.status === 403 ? "Access denied" : "Something went wrong"}</p>
      <p className="muted text-sm mt-1">{error.message}</p>
    </div>
  );
}

/** Label + input area + the backend's error message for that field. */
export function Field({ label, name, errors, help, children, className = "" }) {
  const msg = errors && errors[name] ? errors[name][0] : null;
  return (
    <div className={className}>
      {label && <label className="label" htmlFor={name}>{label}</label>}
      {children}
      {help && !msg && <div className="text-xs muted mt-1">{help}</div>}
      {msg && <div className="field-error">{msg}</div>}
    </div>
  );
}

export function Pagination({ page, pages, onPage }) {
  if (!pages || pages <= 1) return null;
  return (
    <div className="flex items-center justify-between px-5 py-3 border-t border-slate-200 text-sm">
      <span className="muted">Page {page} of {pages}</span>
      <div className="flex gap-2">
        <button className="btn-outline !py-1" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
        <button className="btn-outline !py-1" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
      </div>
    </div>
  );
}

/** Dialog box. While open it marks the page busy, so live updates do not redraw under it. */
export function Modal({ title, open, onClose, children, wide = false }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div data-modal-open="1" className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-sm" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`max-h-[92vh] w-full overflow-y-auto rounded-2xl bg-white shadow-2xl ${wide ? "max-w-4xl" : "max-w-lg"}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="flex items-center justify-between border-b border-mint-200 px-5 py-3">
          <h2 className="font-semibold">{title}</h2>
          <button className="text-2xl leading-none text-slate-400 hover:text-ink" onClick={onClose} aria-label="Close">×</button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function Options({ list, placeholder }) {
  return (
    <>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {list.map((o) => (typeof o === "object" ? <option key={o.value} value={o.value}>{o.label}</option> : <option key={o} value={o}>{o}</option>))}
    </>
  );
}

export function ActiveBadge({ active }) {
  return active
    ? <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">Active</span>
    : <span className="rounded-full bg-zinc-200 px-2.5 py-0.5 text-xs font-semibold text-zinc-600">Inactive</span>;
}

/** Star rating. <Stars value={4.5} /> shows it; <Stars value={n} onChange={setN} /> lets people choose. */
export function Stars({ value = 0, onChange, size = "text-lg" }) {
  const full = Math.round(value);
  if (!onChange) {
    return <span className={`${size} tracking-tight text-amber-400`} aria-label={`${value} out of 5 stars`}>{"★".repeat(full)}<span className="text-slate-300">{"★".repeat(5 - full)}</span></span>;
  }
  return (
    <span className="inline-flex gap-1" role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? "s" : ""}`} onClick={() => onChange(n)}
          className={`text-3xl leading-none transition hover:scale-110 ${n <= value ? "text-amber-400" : "text-slate-300"}`}>★</button>
      ))}
    </span>
  );
}
