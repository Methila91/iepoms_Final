"use client";
// Reports (Admin) — GET /api/reports?from&to (Bangladesh dates). Numbers come straight from the database.
import { useState } from "react";
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend } from "recharts";
import { useApi } from "@/lib/client/hooks";
import { withQuery } from "@/lib/client/api";
import { STATUS_LABELS, money, num } from "@/lib/client/format";
import { PageHeader, Loading, ErrorBox, StatCard, Empty } from "@/components/ui";

const pct = (a, b) => (b ? `${Math.round((a / b) * 1000) / 10}%` : "—");
const COLORS = ["#94a3b8", "#5ad8ff", "#6366f1", "#f59e0b", "#f97316", "#2ff5c8", "#0fb98d", "#a1a1aa"];

function toCsv(rows) {
  return rows.map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n");
}

export default function ReportsPage() {
  const [range, setRange] = useState({ from: "", to: "" });
  const [query, setQuery] = useState({});
  const { data, error, loading } = useApi(withQuery("/api/reports", query));

  const download = () => {
    const rows = [["Report", `${data.from} to ${data.to}`], [], ["Editor", "Open orders", "Delivered", "On time", "On-time %", "Revision rounds", "Client rating"],
      ...data.editors.map((e) => [e.name, e.openOrders, e.delivered, e.onTime, pct(e.onTime, e.delivered), e.revisions, e.rating ?? ""]), [],
      ["Service", "Category", "Order lines", "Images", "Value (USD)"], ...data.services.map((s) => [s.name, s.category, s.lines, s.images, s.value.toFixed(2)])];
    const blob = new Blob([toCsv(rows)], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `iepoms-report-${data.from}-to-${data.to}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const statusData = data ? Object.entries(data.status).filter(([, n]) => n > 0).map(([s, n]) => ({ name: STATUS_LABELS[s], value: n })) : [];

  return (
    <>
      <PageHeader title="Reports" sub={data ? `${data.from} to ${data.to} (Bangladesh time)` : ""}>
        {data && <button className="btn-outline" onClick={download}>Download CSV</button>}
        {data && <button className="btn-outline" onClick={() => window.print()}>Print</button>}
      </PageHeader>
      <form className="card mb-5 flex flex-wrap items-end gap-3 p-4" onSubmit={(e) => { e.preventDefault(); e.currentTarget.dataset.dirty = ""; setQuery(range); }}>
        <div><label className="label" htmlFor="from">From</label><input id="from" type="date" className="input" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} /></div>
        <div><label className="label" htmlFor="to">To</label><input id="to" type="date" className="input" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} /></div>
        <button className="btn-primary">Show</button>
        <span className="text-xs muted">Empty = last 30 days.</span>
      </form>
      {loading && !data && <Loading />}
      {error && <ErrorBox error={error} />}
      {data && (
        <>
          <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <StatCard label="On-time delivery" value={data.otdr.rate === null ? "—" : `${data.otdr.rate}%`} note={`${data.otdr.onTime} on time, ${data.otdr.late} late`} tone="success" />
            <StatCard label="Orders received" value={num(data.summary.received)} note={`${num(data.summary.images)} images · ${data.summary.cancelled} cancelled`} tone="brand" />
            <StatCard label="QC first-pass approval" value={pct(data.summary.firstPass, data.summary.firstReviews)} note={`${data.summary.firstPass} of ${data.summary.firstReviews} first reviews · ${data.summary.revisions} revision rounds`} />
            <StatCard label="Delivered value" value={money(data.summary.deliveredValue)} note={`Open orders overdue now: ${data.overdue}`} />
            <StatCard label="Client rating" value={data.reviews.average === null ? "—" : `${data.reviews.average} ★`} note={`${data.reviews.count} review(s) in this period`} />
          </div>
          <div className="mb-5 grid gap-5 xl:grid-cols-3">
            <div className="card xl:col-span-2 overflow-x-auto">
              <div className="card-head">Editor performance</div>
              {!data.editors.length ? <Empty>No editors.</Empty> : (
                <table className="table"><thead><tr><th>Editor</th><th>Open now</th><th>Delivered</th><th>On time</th><th>Revision rounds</th><th>Client rating</th></tr></thead>
                  <tbody>{data.editors.map((e) => <tr key={e.id}><td>{e.name}{!e.isActive && <span className="text-xs muted"> (inactive)</span>}</td><td>{e.openOrders}</td><td>{e.delivered}</td><td>{e.onTime} ({pct(e.onTime, e.delivered)})</td><td>{e.revisions}</td><td>{e.rating === null ? "—" : `${e.rating} ★ (${e.ratings})`}</td></tr>)}</tbody></table>
              )}
            </div>
            <div className="card">
              <div className="card-head">All orders by status (now)</div>
              <div className="h-72 p-2">
                {!statusData.length ? <Empty>No orders.</Empty> : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart><Pie data={statusData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={85}>{statusData.map((s, i) => <Cell key={s.name} fill={COLORS[i % COLORS.length]} />)}</Pie><Tooltip /><Legend /></PieChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>
          <div className="card overflow-x-auto">
            <div className="card-head">Services ordered in this period</div>
            {!data.services.length ? <Empty>No orders in this period.</Empty> : (
              <table className="table"><thead><tr><th>Service</th><th>Category</th><th>Order lines</th><th>Images</th><th>Value</th></tr></thead>
                <tbody>{data.services.map((s) => <tr key={s.id}><td>{s.name}</td><td>{s.category}</td><td>{s.lines}</td><td>{num(s.images)}</td><td>{money(s.value)}</td></tr>)}</tbody></table>
            )}
          </div>
        </>
      )}
    </>
  );
}
