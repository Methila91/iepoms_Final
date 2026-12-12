"use client";
// Orders list — GET /api/orders?q&status&priority&clientId&editorId&overdue&from&to&sort&page
// The filters live in the address bar, so a filtered list can be bookmarked or shared.
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus } from "lucide-react";
import { useApi } from "@/lib/client/hooks";
import { withQuery } from "@/lib/client/api";
import { STATUS_LABELS } from "@/lib/client/format";
import { useSession } from "@/components/Providers";
import { PageHeader, Loading, ErrorBox, Pagination, Options } from "@/components/ui";
import OrderTable from "@/components/OrderTable";

const KEYS = ["q", "status", "priority", "clientId", "editorId", "overdue", "from", "to", "sort", "page"];

function OrdersList() {
  const { user } = useSession();
  const params = useSearchParams();
  const router = useRouter();
  const current = Object.fromEntries(KEYS.map((k) => [k, params.get(k) || ""]));
  const key = params.toString();
  const [f, setF] = useState(current);
  // When the address changes (Filter, Reset, back button), show its filters in the form.
  useEffect(() => { setF(Object.fromEntries(KEYS.map((k) => [k, new URLSearchParams(key).get(k) || ""]))); }, [key]);

  const { data, error, loading } = useApi(withQuery("/api/orders", current));
  const { data: lists } = useApi(user.role === "admin" ? "/api/orders/form-data" : null, { live: false });

  const go = (next) => router.push(withQuery("/orders", next));
  const apply = (e) => { e.preventDefault(); e.currentTarget.dataset.dirty = ""; go({ ...f, page: "" }); };
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  return (
    <>
      <PageHeader title={user.role === "admin" ? "Orders" : user.role === "editor" ? "My Orders" : "Reviewed Orders"} sub={data ? `${data.total} order(s)` : ""}>
        {user.role === "admin" && <Link href="/orders/new" className="btn-primary"><Plus size={16} /> New order</Link>}
      </PageHeader>
      <form onSubmit={apply} className="card mb-5 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6">
        <input className="input lg:col-span-2" placeholder="Order no., title or client" value={f.q} onChange={set("q")} aria-label="Search" />
        <select className="input" value={f.status} onChange={set("status")} aria-label="Status">
          <option value="">All statuses</option><option value="active">All open</option><option value="awaiting">Waiting for confirmation</option>
          {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select className="input" value={f.priority} onChange={set("priority")} aria-label="Priority"><Options placeholder="Any priority" list={[{ value: "urgent", label: "Urgent" }, { value: "high", label: "High" }, { value: "normal", label: "Normal" }, { value: "low", label: "Low" }]} /></select>
        <select className="input" value={f.sort} onChange={set("sort")} aria-label="Sort"><option value="">Newest first</option><option value="due">Due time (earliest)</option><option value="received">Received (latest)</option></select>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.overdue === "1"} onChange={(e) => setF({ ...f, overdue: e.target.checked ? "1" : "" })} /> Overdue only</label>
        {lists && (
          <>
            <select className="input" value={f.clientId} onChange={set("clientId")} aria-label="Client"><option value="">All clients</option>{lists.allClients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
            <select className="input" value={f.editorId} onChange={set("editorId")} aria-label="Editor"><option value="">All editors</option>{lists.editors.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select>
          </>
        )}
        <input type="date" className="input" value={f.from} onChange={set("from")} aria-label="Received from" title="Received from" />
        <input type="date" className="input" value={f.to} onChange={set("to")} aria-label="Received to" title="Received to" />
        <div className="flex gap-2"><button className="btn-primary flex-1">Filter</button><button type="button" className="btn-outline" onClick={() => go({})}>Reset</button></div>
      </form>
      {loading && !data && <Loading />}
      {error && <ErrorBox error={error} />}
      {data && (
        <div className="card">
          <OrderTable orders={data.rows} showEditor={user.role !== "editor"} />
          <Pagination page={data.page} pages={data.pages} onPage={(p) => go({ ...current, page: String(p) })} />
        </div>
      )}
    </>
  );
}

export default function OrdersPage() {
  return <Suspense fallback={<Loading />}><OrdersList /></Suspense>;
}
