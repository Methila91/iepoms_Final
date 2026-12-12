"use client";
// Client reviews (Admin) — GET /api/reviews, POST /api/reviews/{id}/toggle (show/hide on the website).
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";
import { Eye, EyeOff } from "lucide-react";
import { api } from "@/lib/client/api";
import { useApi } from "@/lib/client/hooks";
import { dt } from "@/lib/client/format";
import { PageHeader, Loading, ErrorBox, Empty, StatCard, Stars } from "@/components/ui";

export default function ReviewsPage() {
  const [filter, setFilter] = useState("");
  const { data, error, loading, reload } = useApi(`/api/reviews${filter ? `?rating=${filter}` : ""}`);
  const toggle = async (r) => {
    try { const x = await api(`/api/reviews/${r.id}/toggle`, { method: "POST" }); toast.success(x.message); reload(); } catch (e) { toast.error(e.message); }
  };
  return (
    <>
      <PageHeader title="Client reviews" sub="Clients rate their orders after delivery. Shown reviews appear on the home page." />
      {loading && !data && <Loading />}
      {error && <ErrorBox error={error} />}
      {data && (
        <>
          <div className="mb-5 grid gap-4 sm:grid-cols-3">
            <StatCard label="Average rating" value={data.summary.average === null ? "—" : `${data.summary.average} ★`} note={`${data.summary.count} review(s)`} tone="brand" />
            <StatCard label="Shown on website" value={data.published.count} note={data.published.average === null ? "" : `average ${data.published.average} ★`} tone="success" />
            <div className="card p-4 text-sm">
              {[5, 4, 3, 2, 1].map((n) => (
                <button key={n} onClick={() => setFilter(filter === String(n) ? "" : String(n))} className={`flex w-full items-center gap-2 rounded px-1 py-0.5 ${filter === String(n) ? "bg-mint-100" : ""}`}>
                  <span className="w-10 text-left">{n} ★</span>
                  <span className="h-2 flex-1 overflow-hidden rounded bg-slate-100"><span className="block h-2 bg-amber-400" style={{ width: `${data.summary.count ? ((data.stars[n] || 0) / data.summary.count) * 100 : 0}%` }} /></span>
                  <span className="w-6 text-right muted">{data.stars[n] || 0}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="card overflow-x-auto">
            {!data.rows.length ? <Empty>{filter ? "No reviews with this rating." : "No reviews yet. Clients can rate an order on its page after it is delivered."}</Empty> : (
              <table className="table">
                <thead><tr><th>Rating</th><th>Comment</th><th>Order</th><th>Client</th><th>Editor</th><th>Date</th><th></th></tr></thead>
                <tbody>{data.rows.map((r) => (
                  <tr key={r.id} className={r.isPublished ? "" : "opacity-60"}>
                    <td className="whitespace-nowrap"><Stars value={r.rating} size="text-base" /></td>
                    <td className="max-w-md text-sm">{r.comment || <span className="muted">—</span>}</td>
                    <td><Link className="link" href={`/orders/${r.orderId}`}>{r.orderCode}</Link>{r.service && <div className="text-xs muted">{r.service}</div>}</td>
                    <td>{r.company}<div className="text-xs muted">{r.fullName}</div></td>
                    <td>{r.editor || "—"}</td>
                    <td className="whitespace-nowrap text-xs">{dt(r.updatedAt)}</td>
                    <td className="whitespace-nowrap text-right"><button className="btn-outline !px-2.5 !py-1 text-xs" onClick={() => toggle(r)}>{r.isPublished ? <><EyeOff size={13} /> Hide</> : <><Eye size={13} /> Show</>}</button></td>
                  </tr>
                ))}</tbody>
              </table>
            )}
          </div>
        </>
      )}
    </>
  );
}
