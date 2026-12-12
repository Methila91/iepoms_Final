"use client";
// QC Queue — GET /api/qc. Orders waiting for review; a reviewer cannot review an order they edited.
import Link from "next/link";
import { useApi } from "@/lib/client/hooks";
import { PageHeader, Loading, ErrorBox, Empty, DueCell, PriorityBadge } from "@/components/ui";
import { useWorkflow } from "@/components/WorkflowDialog";

export default function QcPage() {
  const { data, error, loading, reload } = useApi("/api/qc");
  const wf = useWorkflow(reload);
  return (
    <>
      <PageHeader title="QC Queue" sub="Open an order to check the output files, then approve or send it back." />
      {loading && !data && <Loading />}
      {error && <ErrorBox error={error} />}
      {data && (
        <div className="card">
          {!data.length ? <Empty>Nothing is waiting for QC.</Empty> : (
            <div className="overflow-x-auto"><table className="table">
              <thead><tr><th>Order</th><th>Client</th><th>Editor</th><th>Round</th><th>Due</th><th></th></tr></thead>
              <tbody>{data.map((o) => (
                <tr key={o.id} className={o.overdue ? "bg-red-50/60" : ""}>
                  <td><Link className="font-semibold link" href={`/orders/${o.id}`}>{o.orderCode}</Link><div className="text-xs muted">{o.title}</div>{o.priority !== "normal" && <PriorityBadge priority={o.priority} />}</td>
                  <td>{o.client && o.client.name}</td>
                  <td>{o.editor ? o.editor.name : "—"}</td>
                  <td>{o.round}</td>
                  <td><DueCell o={o} /></td>
                  <td className="whitespace-nowrap text-right">
                    {o.blocked ? <span className="text-xs muted">You edited this order — another QC must review it.</span> : (
                      <div className="flex justify-end gap-2">
                        <Link className="btn-outline !py-1" href={`/orders/${o.id}`}>Check files</Link>
                        <button className="btn-success !py-1" onClick={() => wf.run(o, "approve")}>Approve</button>
                        <button className="btn-danger !py-1" onClick={() => wf.run(o, "reject")}>Send back</button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </div>
      )}
      {wf.dialog}
    </>
  );
}
