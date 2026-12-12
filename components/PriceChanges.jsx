"use client";
// Price changes of one order (fair price rule, lib/prices.js): the waiting proposal and the history.
// Used on the staff order page and on the client's portal order page.
import { dt, money } from "@/lib/client/format";

const STATUS = {
  applied: ["Changed", "bg-sky-100 text-sky-800"],
  pending: ["Waiting for the client", "bg-amber-100 text-amber-800"],
  accepted: ["Accepted", "bg-emerald-100 text-emerald-800"],
  declined: ["Declined: old price kept", "bg-rose-100 text-rose-800"],
  withdrawn: ["Withdrawn: old price kept", "bg-slate-100 text-slate-700"],
};

/** Old and new price of each line side by side. */
export function PriceLines({ change }) {
  const oldBy = new Map(change.oldLines.map((l) => [`${l.serviceId}`, l]));
  return (
    <table className="table text-sm">
      <thead><tr><th>Service</th><th>Images</th><th>Now</th><th>Proposed</th></tr></thead>
      <tbody>{change.newLines.map((l, i) => {
        const before = oldBy.get(`${l.serviceId}`);
        const changed = !before || before.quantity !== l.quantity || Number(before.unitPrice) !== Number(l.unitPrice);
        return (
          <tr key={i}><td>{l.serviceName}</td><td>{before && before.quantity !== l.quantity ? <>{before.quantity} → <b>{l.quantity}</b></> : l.quantity}</td>
            <td>{before ? money(before.lineTotal) : "—"}</td><td className={changed ? "font-bold" : ""}>{money(l.lineTotal)}</td></tr>
        );
      })}</tbody>
      <tfoot><tr><td colSpan={2} className="font-semibold">Total</td><td>{money(change.oldTotal)}</td><td className="font-bold">{money(change.newTotal)}</td></tr></tfoot>
    </table>
  );
}

/** The waiting proposal with the buttons passed in as children. */
export function PriceProposal({ change, title, children }) {
  if (!change) return null;
  return (
    <div className="mb-4 overflow-hidden rounded-xl border border-amber-300 bg-amber-50">
      <div className="p-4 text-sm">
        <b>{title}</b> {money(change.oldTotal)} → <b>{money(change.newTotal)}</b>
        <div className="mt-1">Reason: {change.reason}</div>
        <div className="mt-1 text-xs muted">Proposed {dt(change.createdAt)}. Until it is accepted, the price stays {money(change.oldTotal)}.</div>
      </div>
      <div className="bg-white/70"><PriceLines change={change} /></div>
      {children && <div className="flex flex-wrap justify-end gap-2 p-3">{children}</div>}
    </div>
  );
}

/** Earlier price changes (not the waiting one). */
export function PriceHistory({ list }) {
  const done = (list || []).filter((c) => c.status !== "pending");
  if (!done.length) return null;
  return (
    <div className="card">
      <div className="card-head">Price changes <span className="text-xs font-normal muted">every change is kept</span></div>
      <ul className="divide-y divide-mint-100">{done.map((c) => {
        const [label, tone] = STATUS[c.status] || [c.status, ""];
        return (
          <li key={c.id} className="px-5 py-3 text-sm">
            <div className="flex flex-wrap items-center gap-2"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${tone}`}>{label}</span><span>{money(c.oldTotal)} → <b>{money(c.newTotal)}</b></span><span className="text-xs muted">{dt(c.decidedAt || c.createdAt)}</span></div>
            <div className="mt-1 text-ink/80">Reason: {c.reason}</div>
            {c.note && <div className="mt-0.5 text-xs muted">{c.recordedByAdmin ? "Agreement recorded" : "Note"}{c.decidedBy ? ` by ${c.decidedBy}` : ""}: {c.note}</div>}
          </li>
        );
      })}</ul>
    </div>
  );
}
