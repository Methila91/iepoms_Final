"use client";
// The staff order table used on the dashboard, lists, client page and task screens.
import Link from "next/link";
import { StatusBadge, PriorityBadge, DueCell, Empty } from "@/components/ui";

export default function OrderTable({ orders, showEditor = true, empty = "No orders found." }) {
  if (!orders || !orders.length) return <Empty>{empty}</Empty>;
  return (
    <div className="overflow-x-auto">
      <table className="table">
        <thead>
          <tr><th>Order</th><th>Client</th>{showEditor && <th>Editor</th>}<th>Due</th><th>Status</th></tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.id} className={o.overdue ? "bg-red-50/60" : "hover:bg-slate-50"}>
              <td>
                <Link href={`/orders/${o.id}`} className="font-semibold link">{o.orderCode}</Link>
                <div className="text-xs muted">{o.title}</div>
                {["high", "urgent", "low"].includes(o.priority) && <div className="mt-1"><PriorityBadge priority={o.priority} /></div>}
              </td>
              <td>{o.client ? o.client.name : "—"}</td>
              {showEditor && <td>{o.editor ? o.editor.name : <span className="muted">Unassigned</span>}</td>}
              <td><DueCell o={o} /></td>
              <td><StatusBadge status={o.status} />
                {o.confirmation === "pending" && o.status === "new" && <div className="mt-1 text-xs font-semibold text-amber-700">Needs confirmation</div>}
                {o.confirmation === "declined" && <div className="mt-1 text-xs font-semibold text-rose-600">Declined</div>}
                {o.revisionCount > 0 && <div className="text-xs muted mt-1">Round {o.round}</div>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
