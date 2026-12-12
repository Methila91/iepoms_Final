"use client";
// Clients (Admin) — GET /api/clients?q&status
import Link from "next/link";
import { useState } from "react";
import { Plus } from "lucide-react";
import { useApi } from "@/lib/client/hooks";
import { withQuery } from "@/lib/client/api";
import { PageHeader, Loading, ErrorBox, Empty, ActiveBadge } from "@/components/ui";

export default function ClientsPage() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [query, setQuery] = useState({});
  const { data, error, loading } = useApi(withQuery("/api/clients", query));
  return (
    <>
      <PageHeader title="Clients" sub={data ? `${data.length} client(s)` : ""}><Link href="/clients/new" className="btn-primary"><Plus size={16} /> Add client</Link></PageHeader>
      <form className="card mb-5 flex flex-wrap gap-3 p-4" onSubmit={(e) => { e.preventDefault(); e.currentTarget.dataset.dirty = ""; setQuery({ q, status }); }}>
        <input className="input max-w-xs" placeholder="Search by name" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search clients" />
        <select className="input max-w-44" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status"><option value="">All</option><option value="active">Active</option><option value="inactive">Inactive</option></select>
        <button className="btn-primary">Filter</button>
      </form>
      {loading && !data && <Loading />}
      {error && <ErrorBox error={error} />}
      {data && (
        <div className="card overflow-x-auto">
          {!data.length ? <Empty>No clients found.</Empty> : (
            <table className="table">
              <thead><tr><th>Client</th><th>Contact</th><th>Country</th><th>Orders</th><th>Status</th></tr></thead>
              <tbody>{data.map((c) => (
                <tr key={c.id}><td><Link className="font-semibold link" href={`/clients/${c.id}`}>{c.name}</Link></td><td className="text-sm">{c.email || "—"}{c.phone && <div className="text-xs muted">{c.phone}</div>}</td><td>{c.country || "—"}</td><td>{c.orderCount}</td><td><ActiveBadge active={c.isActive} /></td></tr>
              ))}</tbody>
            </table>
          )}
        </div>
      )}
    </>
  );
}
