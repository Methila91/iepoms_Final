"use client";
// Audit log (Admin) — GET /api/audit?action&actorId&orderCode&from&to&page. Read-only: nobody can edit it.
import Link from "next/link";
import { useState } from "react";
import { useApi } from "@/lib/client/hooks";
import { withQuery } from "@/lib/client/api";
import { dt, STATUS_LABELS } from "@/lib/client/format";
import { actionLabel, detailText } from "@/lib/client/actions";
import { PageHeader, Loading, ErrorBox, Empty, Pagination } from "@/components/ui";

export default function AuditPage() {
  const [f, setF] = useState({ action: "", actorId: "", orderCode: "", from: "", to: "" });
  const [query, setQuery] = useState({});
  const { data, error, loading } = useApi(withQuery("/api/audit", query));
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <>
      <PageHeader title="Audit Log" sub={data ? `${data.total} entr${data.total === 1 ? "y" : "ies"} · every change is recorded and cannot be edited` : ""} />
      <form className="card mb-5 grid gap-3 p-4 sm:grid-cols-3 lg:grid-cols-6" onSubmit={(e) => { e.preventDefault(); e.currentTarget.dataset.dirty = ""; setQuery({ ...f, page: "" }); }}>
        <select className="input" value={f.action} onChange={set("action")} aria-label="Action"><option value="">All actions</option>{data && data.actions.map((a) => <option key={a} value={a}>{actionLabel(a)}</option>)}</select>
        <select className="input" value={f.actorId} onChange={set("actorId")} aria-label="User"><option value="">All users</option>{data && data.users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>
        <input className="input" placeholder="Order no." value={f.orderCode} onChange={set("orderCode")} aria-label="Order number" />
        <input type="date" className="input" value={f.from} onChange={set("from")} aria-label="From" />
        <input type="date" className="input" value={f.to} onChange={set("to")} aria-label="To" />
        <button className="btn-primary">Filter</button>
      </form>
      {loading && !data && <Loading />}
      {error && <ErrorBox error={error} />}
      {data && (
        <div className="card overflow-x-auto">
          {!data.rows.length ? <Empty>No entries.</Empty> : (
            <table className="table">
              <thead><tr><th>Time</th><th>Who</th><th>Action</th><th>Order</th><th>Status change</th><th>Details</th></tr></thead>
              <tbody>{data.rows.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap text-xs">{dt(r.createdAt)}</td>
                  <td>{r.actorName}{r.ipAddress && <div className="text-xs muted">{r.ipAddress}</div>}</td>
                  <td>{actionLabel(r.action)}<div className="text-[10px] muted">{r.action}</div></td>
                  <td>{r.orderCode ? <Link className="link" href={`/orders/${r.orderId}`}>{r.orderCode}</Link> : r.entityType ? <span className="text-xs muted">{r.entityType} #{r.entityId}</span> : "—"}</td>
                  <td className="whitespace-nowrap text-xs">{r.fromStatus && r.toStatus && r.fromStatus !== r.toStatus ? `${STATUS_LABELS[r.fromStatus] || r.fromStatus} → ${STATUS_LABELS[r.toStatus] || r.toStatus}` : r.toStatus && !r.fromStatus ? STATUS_LABELS[r.toStatus] : "—"}</td>
                  <td className="max-w-md text-xs">{detailText(r.details)}</td>
                </tr>
              ))}</tbody>
            </table>
          )}
          <Pagination page={data.page} pages={data.pages} onPage={(p) => setQuery({ ...query, page: String(p) })} />
        </div>
      )}
    </>
  );
}
