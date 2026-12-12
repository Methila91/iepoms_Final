"use client";
// Workflow board (Kanban) — GET /api/board. Drag a card to another column, or use its "Move" menu.
// Only moves this user may make are offered; the backend checks them again.
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";
import { useApi } from "@/lib/client/hooks";
import { STATUS_LABELS } from "@/lib/client/format";
import { PageHeader, Loading, ErrorBox, DueCell, PriorityBadge } from "@/components/ui";
import { useWorkflow, STEP_LABELS } from "@/components/WorkflowDialog";

export default function BoardPage() {
  const { data, error, loading, reload } = useApi("/api/board");
  const wf = useWorkflow(reload, data ? data.editors : []);
  const [drag, setDrag] = useState(null);
  const [over, setOver] = useState(null);

  const drop = (status) => {
    setOver(null);
    if (!drag || drag.status === status) return setDrag(null);
    const move = drag.moves.find((m) => m.to === status);
    if (!move) toast.error(`${drag.orderCode} cannot move from ${STATUS_LABELS[drag.status]} to ${STATUS_LABELS[status]} (not allowed for you or not a valid step).`);
    else wf.run(drag, move.action);
    setDrag(null);
  };

  return (
    <>
      <PageHeader title="Workflow Board" sub="Drag a card to the next column. Delivered shows the last 7 days." />
      {loading && !data && <Loading />}
      {error && <ErrorBox error={error} />}
      {data && (
        <div className="flex gap-3 overflow-x-auto pb-4" {...(drag ? { "data-dragging": "1" } : {})}>
          {data.columns.map((col) => {
            const allowed = drag && drag.moves.some((m) => m.to === col.status);
            return (
              <div key={col.status}
                onDragOver={(e) => { if (drag) { e.preventDefault(); setOver(col.status); } }}
                onDragLeave={() => setOver((o) => (o === col.status ? null : o))}
                onDrop={(e) => { e.preventDefault(); drop(col.status); }}
                className={`flex w-72 shrink-0 flex-col rounded-xl border-2 bg-slate-100 ${over === col.status ? (allowed ? "border-brand bg-sky-50" : "border-red-300") : allowed ? "border-dashed border-brand/50" : "border-transparent"}`}>
                <div className="flex items-center justify-between px-3 py-2 text-sm font-semibold">{col.label}<span className="rounded-full bg-white px-2 text-xs">{col.cards.length}</span></div>
                <div className="flex min-h-24 flex-col gap-2 px-2 pb-2">
                  {col.cards.map((c) => (
                    <div key={c.id} draggable={c.moves.length > 0}
                      onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; setDrag(c); }}
                      onDragEnd={() => { setDrag(null); setOver(null); }}
                      className={`rounded-lg border bg-white p-3 text-sm shadow-sm ${c.overdue ? "border-red-300" : "border-slate-200"} ${c.moves.length ? "cursor-grab" : ""}`}>
                      <div className="flex items-start justify-between gap-2">
                        <Link href={`/orders/${c.id}`} className="font-semibold link">{c.orderCode}</Link>
                        {c.priority !== "normal" && <PriorityBadge priority={c.priority} />}
                      </div>
                      <div className="text-xs muted">{c.title}</div>
                      {c.confirmation === "pending" && <Link href={`/orders/${c.id}`} className="mt-1 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">Needs confirmation →</Link>}
                      <div className="mt-1 text-xs">{c.client && c.client.name}{c.editor && <> · {c.editor.name}</>}</div>
                      <div className="mt-1 text-xs"><DueCell o={c} /></div>
                      {c.moves.length > 0 && (
                        <select className="input mt-2 !py-1 text-xs" value="" aria-label={`Move ${c.orderCode}`} onChange={(e) => { const m = c.moves.find((x) => x.to === e.target.value); if (m) wf.run(c, m.action); }}>
                          <option value="">Move…</option>
                          {c.moves.map((m) => <option key={m.to} value={m.to}>{STEP_LABELS[m.action]} → {STATUS_LABELS[m.to]}</option>)}
                        </select>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {wf.dialog}
    </>
  );
}
