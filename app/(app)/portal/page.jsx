"use client";
// Client portal home — GET /api/portal/orders?page. Clients only ever see their own company's orders.
import Link from "next/link";
import { useState } from "react";
import { Plus } from "lucide-react";
import { useApi } from "@/lib/client/hooks";
import { dtShort, money } from "@/lib/client/format";
import { PageHeader, Loading, ErrorBox, Empty, Pagination, StatCard, ClientStatusBadge } from "@/components/ui";

export default function PortalPage() {
  const [page, setPage] = useState(1);
  const { data, error, loading } = useApi(`/api/portal/orders?page=${page}`);
  return (
    <>
      <PageHeader title={data && data.client ? data.client.name : "My orders"} sub="Follow your orders here. This page updates itself.">
        <Link href="/portal/orders/new" className="btn-primary"><Plus size={16} /> New order</Link>
      </PageHeader>
      {loading && !data && <Loading />}
      {error && <ErrorBox error={error} />}
      {data && (
        <>
          <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Waiting for confirmation" value={data.counts.waiting} note="We confirm new orders quickly" />
            <StatCard label="In progress" value={data.counts.active} tone="brand" />
            <StatCard label="Delivered" value={data.counts.delivered} tone="success" />
            <StatCard label="All orders" value={data.total} />
          </div>
          <div className="card overflow-x-auto">
            {!data.orders.length ? <Empty>No orders yet. <Link className="link" href="/portal/orders/new">Place your first order</Link>.</Empty> : (
              <table className="table">
                <thead><tr><th>Order</th><th>Received</th><th>Expected delivery</th><th>Total</th><th>Status</th></tr></thead>
                <tbody>{data.orders.map((o) => (
                  <tr key={o.id}>
                    <td><Link className="font-semibold link" href={`/portal/orders/${o.id}`}>{o.orderCode}</Link><div className="text-xs muted">{o.title}</div></td>
                    <td>{dtShort(o.receivedAt)}</td>
                    <td>{o.stage === "delivered" ? <span className="text-emerald-700">Delivered {dtShort(o.deliveredAt)}</span> : o.stage === "cancelled" ? "—" : dtShort(o.dueAt)}</td>
                    <td>{money(o.totalAmount)}</td>
                    <td><ClientStatusBadge order={o} /></td>
                  </tr>
                ))}</tbody>
              </table>
            )}
            <Pagination page={data.page} pages={data.pages} onPage={setPage} />
          </div>
        </>
      )}
    </>
  );
}
