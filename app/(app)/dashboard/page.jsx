"use client";
// Dashboard — data from GET /api/dashboard (different for Admin, Editor and QC). Live: refreshes itself.
import Link from "next/link";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, CartesianGrid } from "recharts";
import { useApi } from "@/lib/client/hooks";
import { useSession } from "@/components/Providers";
import { PageHeader, StatCard, Loading, ErrorBox, Empty } from "@/components/ui";
import OrderTable from "@/components/OrderTable";

function AdminDashboard({ d }) {
  const c = d.counts;
  const open = c.new + c.assigned + c.in_progress + c.in_qc + c.revision_required + c.approved;
  return (
    <>
      {(d.awaiting > 0 || d.pendingSignups > 0) && (
        <div className="mb-5 grid gap-4 sm:grid-cols-2">
          {d.awaiting > 0 && <StatCard label="Client orders to confirm" value={d.awaiting} note="Placed online, waiting for your confirmation" href="/orders?status=awaiting" tone="danger" />}
          {d.pendingSignups > 0 && <StatCard label="Sign-ups to approve" value={d.pendingSignups} note="New client accounts that cannot sign in yet" href="/signups" tone="danger" />}
        </div>
      )}
      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Open orders" value={open} note={`${c.new} new · ${c.approved} ready to deliver`} href="/orders?status=active" tone="brand" />
        <StatCard label="Overdue" value={d.overdue} note="Open orders past their due time" href="/orders?overdue=1" tone={d.overdue ? "danger" : undefined} />
        <StatCard label="In QC" value={c.in_qc} note={`${c.revision_required} waiting for rework`} href="/orders?status=in_qc" />
        <StatCard label={`On-time delivery (${d.days} days)`} value={d.otdr.rate === null ? "—" : `${d.otdr.rate}%`} note={`${d.otdr.onTime} of ${d.otdr.delivered} delivered on time`} tone="success" />
      </div>
      <div className="mb-5 grid gap-5 xl:grid-cols-3">
        <div className="card xl:col-span-2">
          <div className="card-head">Orders received and delivered (last 14 days)</div>
          <div className="h-72 p-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={d.series}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="day" fontSize={12} />
                <YAxis allowDecimals={false} fontSize={12} />
                <Tooltip />
                <Legend />
                <Bar dataKey="received" name="Received" fill="#a6f4d9" radius={[4, 4, 0, 0]} />
                <Bar dataKey="delivered" name="Delivered" fill="#0fb98d" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="card">
          <div className="card-head">Editor workload</div>
          {!d.editors.length ? <Empty>No editors yet.</Empty> : (
            <table className="table">
              <thead><tr><th>Editor</th><th>Open</th><th>Delivered ({d.days}d)</th></tr></thead>
              <tbody>{d.editors.map((e) => (
                <tr key={e.id}><td>{e.name}{!e.isActive && <span className="ml-1 text-xs muted">(inactive)</span>}</td><td>{e.openOrders}</td><td>{e.delivered}{e.delivered > 0 && <span className="text-xs muted"> · {e.onTime} on time</span>}</td></tr>
              ))}</tbody>
            </table>
          )}
        </div>
      </div>
      <div className="grid gap-5 xl:grid-cols-2">
        <div className="card"><div className="card-head">Overdue orders <Link className="link text-sm font-normal" href="/orders?overdue=1">View all</Link></div><OrderTable orders={d.overdueList} empty="Nothing is overdue." /></div>
        <div className="card"><div className="card-head">Latest orders <Link className="link text-sm font-normal" href="/orders">View all</Link></div><OrderTable orders={d.recent} /></div>
        <div className="card xl:col-span-2"><div className="card-head">Orders with {d.threshold} or more revision rounds</div><OrderTable orders={d.flagged} empty="No order has needed that many revisions." /></div>
      </div>
    </>
  );
}

function EditorDashboard({ d }) {
  const c = d.counts;
  return (
    <>
      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Revision required" value={c.revision_required || 0} href="/tasks" tone={c.revision_required ? "danger" : undefined} />
        <StatCard label="In progress" value={c.in_progress || 0} href="/tasks" tone="brand" />
        <StatCard label="Assigned, not started" value={c.assigned || 0} href="/tasks" />
        <StatCard label="Waiting in QC" value={c.in_qc || 0} />
      </div>
      <div className="card"><div className="card-head">My work queue (earliest due first) <Link className="link text-sm font-normal" href="/tasks">Open My Tasks</Link></div><OrderTable orders={d.queue} showEditor={false} empty="No open work. New assignments appear here automatically." /></div>
    </>
  );
}

function QcDashboard({ d }) {
  return (
    <>
      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <StatCard label="Waiting for review" value={d.counts.queue} href="/qc" tone="brand" />
        <StatCard label={`I approved (${d.days} days)`} value={d.counts.approved} tone="success" />
        <StatCard label={`I sent back (${d.days} days)`} value={d.counts.rejected} />
      </div>
      <div className="card"><div className="card-head">QC queue (earliest due first) <Link className="link text-sm font-normal" href="/qc">Open QC Queue</Link></div><OrderTable orders={d.queue} empty="Nothing waiting for QC." /></div>
    </>
  );
}

export default function DashboardPage() {
  const { user } = useSession();
  const { data, error, loading } = useApi("/api/dashboard");
  return (
    <>
      <PageHeader title={`Hello, ${user.name.split(" ")[0]}`} sub="This page updates itself when anyone changes an order." />
      {loading && !data && <Loading />}
      {error && <ErrorBox error={error} />}
      {data && data.role === "admin" && <AdminDashboard d={data} />}
      {data && data.role === "editor" && <EditorDashboard d={data} />}
      {data && data.role === "qc" && <QcDashboard d={data} />}
    </>
  );
}
