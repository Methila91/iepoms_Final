"use client";
// Deadline calendar — GET /api/calendar?m=YYYY-MM. Each order sits on its due day (Bangladesh time).
import Link from "next/link";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useApi } from "@/lib/client/hooks";
import { ymd, dtShort } from "@/lib/client/format";
import { PageHeader, Loading, ErrorBox } from "@/components/ui";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const pad = (n) => String(n).padStart(2, "0");

export default function CalendarPage() {
  const [m, setM] = useState(() => ymd(new Date()).slice(0, 7));
  const { data, error, loading } = useApi(`/api/calendar?m=${m}`);
  const shift = (d) => { const [y, mo] = m.split("-").map(Number); const t = new Date(Date.UTC(y, mo - 1 + d, 1)); setM(`${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}`); };

  let cells = [];
  if (data) {
    const first = new Date(Date.UTC(data.year, data.month - 1, 1)).getUTCDay(); // 0 = Sunday
    const days = new Date(Date.UTC(data.year, data.month, 0)).getUTCDate();
    cells = Array(first).fill(null).concat(Array.from({ length: days }, (_, i) => i + 1));
    while (cells.length % 7) cells.push(null);
  }
  const today = ymd(new Date());

  return (
    <>
      <PageHeader title="Deadline Calendar" sub="Orders on the day they are due. Red = overdue.">
        <button className="btn-outline" onClick={() => shift(-1)} aria-label="Previous month"><ChevronLeft size={16} /></button>
        <button className="btn-outline" onClick={() => setM(today.slice(0, 7))}>Today</button>
        <button className="btn-outline" onClick={() => shift(1)} aria-label="Next month"><ChevronRight size={16} /></button>
      </PageHeader>
      {loading && !data && <Loading />}
      {error && <ErrorBox error={error} />}
      {data && (
        <div className="card overflow-x-auto">
          <div className="card-head">{MONTHS[data.month - 1]} {data.year}<span className="text-sm font-normal muted">{data.orders.length} order(s)</span></div>
          <div className="grid min-w-[700px] grid-cols-7 text-sm">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <div key={d} className="border-b border-slate-200 px-2 py-1 text-xs font-semibold muted">{d}</div>)}
            {cells.map((day, i) => {
              const key = day ? `${data.year}-${pad(data.month)}-${pad(day)}` : null;
              const list = key ? data.orders.filter((o) => ymd(o.dueAt) === key) : [];
              return (
                <div key={i} className={`min-h-28 border-b border-r border-slate-100 p-1.5 ${key === today ? "bg-sky-50" : ""}`}>
                  {day && <div className={`mb-1 text-xs font-semibold ${key === today ? "text-brand" : "muted"}`}>{day}</div>}
                  {list.map((o) => (
                    <Link key={o.id} href={`/orders/${o.id}`} title={`${o.title} · due ${dtShort(o.dueAt)} · ${o.statusLabel}`}
                      className={`mb-1 block truncate rounded px-1.5 py-0.5 text-xs ${o.overdue ? "bg-red-100 text-red-800" : o.status === "delivered" ? "bg-emerald-100 text-emerald-800" : o.status === "cancelled" ? "bg-zinc-100 text-zinc-500 line-through" : "bg-sky-100 text-sky-800"}`}>
                      {o.orderCode} · {o.statusLabel}
                    </Link>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
