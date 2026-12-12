"use client";
// Notifications — GET /api/notifications?page. Click one to open it (and mark it read).
import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { api } from "@/lib/client/api";
import { useApi } from "@/lib/client/hooks";
import { dt, relTime } from "@/lib/client/format";
import { PageHeader, Loading, ErrorBox, Empty, Pagination } from "@/components/ui";

export default function NotificationsPage() {
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useApi(`/api/notifications?page=${page}`);
  const router = useRouter();
  const readAll = async () => { try { await api("/api/notifications/read-all", { method: "POST" }); toast.success("All notifications marked as read."); reload(); } catch (e) { toast.error(e.message); } };
  const open = async (n) => {
    if (!n.isRead) await api(`/api/notifications/${n.id}/read`, { method: "POST" }).catch(() => {});
    if (n.link) router.push(n.link); else reload();
  };
  return (
    <>
      <PageHeader title="Notifications" sub={data ? `${data.unread} unread` : ""}>{data && data.unread > 0 && <button className="btn-outline" onClick={readAll}>Mark all as read</button>}</PageHeader>
      {loading && !data && <Loading />}
      {error && <ErrorBox error={error} />}
      {data && (
        <div className="card">
          {!data.rows.length ? <Empty>No notifications yet.</Empty> : data.rows.map((n) => (
            <button key={n.id} onClick={() => open(n)} className={`block w-full border-b border-slate-100 px-5 py-3 text-left hover:bg-slate-50 ${n.isRead ? "" : "bg-sky-50"}`}>
              <div className={`text-sm ${n.isRead ? "" : "font-semibold"}`}>{!n.isRead && <span className="mr-2 inline-block h-2 w-2 rounded-full bg-brand" aria-label="unread" />}{n.title}</div>
              {n.body && <div className="text-sm muted">{n.body}</div>}
              <div className="text-xs muted" title={dt(n.createdAt)}>{relTime(n.createdAt)}</div>
            </button>
          ))}
          <Pagination page={data.page} pages={data.pages} onPage={setPage} />
        </div>
      )}
    </>
  );
}
