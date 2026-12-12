"use client";
// My Tasks (Editor) — GET /api/tasks. Buttons run workflow steps; the list refreshes itself.
import Link from "next/link";
import { useApi } from "@/lib/client/hooks";
import { PageHeader, Loading, ErrorBox, Empty, DueCell, PriorityBadge, StatusBadge } from "@/components/ui";
import { useWorkflow } from "@/components/WorkflowDialog";

const GROUPS = [
  ["revision_required", "Revision required — fix these first", "resume", "Start rework"],
  ["in_progress", "In progress", null, null],
  ["assigned", "Assigned — not started", "start", "Start work"],
  ["waiting", "Waiting in QC", null, null],
];

export default function TasksPage() {
  const { data, error, loading, reload } = useApi("/api/tasks");
  const wf = useWorkflow(reload);
  return (
    <>
      <PageHeader title="My Tasks" sub="Your assigned orders, earliest due first." />
      {loading && !data && <Loading />}
      {error && <ErrorBox error={error} />}
      {data && GROUPS.map(([key, title, action, label]) => (
        <div key={key} className="card mb-5">
          <div className="card-head">{title} <span className="text-sm font-normal muted">{data[key].length}</span></div>
          {!data[key].length ? <Empty>Nothing here.</Empty> : (
            <div className="overflow-x-auto"><table className="table">
              <thead><tr><th>Order</th><th>Client</th><th>Due</th><th>Status</th><th></th></tr></thead>
              <tbody>{data[key].map((o) => (
                <tr key={o.id} className={o.overdue ? "bg-red-50/60" : ""}>
                  <td><Link className="font-semibold link" href={`/orders/${o.id}`}>{o.orderCode}</Link><div className="text-xs muted">{o.title}</div>{o.priority !== "normal" && <PriorityBadge priority={o.priority} />}</td>
                  <td>{o.client && o.client.name}</td>
                  <td><DueCell o={o} /></td>
                  <td><StatusBadge status={o.status} />{o.revisionCount > 0 && <div className="text-xs muted">Round {o.round}</div>}</td>
                  <td className="text-right whitespace-nowrap">
                    {action && <button className="btn-primary !py-1" onClick={() => wf.run(o, action)}>{label}</button>}
                    {key === "in_progress" && <Link className="btn-primary !py-1" href={`/orders/${o.id}`}>Add output &amp; submit</Link>}
                  </td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </div>
      ))}
      {wf.dialog}
    </>
  );
}
