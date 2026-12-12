"use client";
// Staff users (Admin) — GET /api/users?q&role, POST /api/users/{id}/toggle, POST /api/users/{id}/reset-link
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";
import { Plus } from "lucide-react";
import { api, withQuery } from "@/lib/client/api";
import { useApi } from "@/lib/client/hooks";
import { ROLE_LABELS, dateOnly } from "@/lib/client/format";
import { useSession } from "@/components/Providers";
import { PageHeader, Loading, ErrorBox, Empty, ActiveBadge } from "@/components/ui";
import { useResetLink } from "@/components/ResetLink";

export default function UsersPage() {
  const { user: me } = useSession();
  const [f, setF] = useState({ q: "", role: "" });
  const [query, setQuery] = useState({});
  const { data, error, loading, reload } = useApi(withQuery("/api/users", query));
  const reset = useResetLink();
  const toggle = async (u) => {
    try { const r = await api(`/api/users/${u.id}/toggle`, { method: "POST" }); toast.success(r.message); reload(); } catch (e) { toast.error(e.message); }
  };
  return (
    <>
      <PageHeader title="Staff Users" sub="Admins, editors and QC reviewers. Client logins are managed on each client's page."><Link href="/users/new" className="btn-primary"><Plus size={16} /> Add user</Link></PageHeader>
      <form className="card mb-5 flex flex-wrap gap-3 p-4" onSubmit={(e) => { e.preventDefault(); e.currentTarget.dataset.dirty = ""; setQuery(f); }}>
        <input className="input max-w-xs" placeholder="Name or email" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} aria-label="Search users" />
        <select className="input max-w-44" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} aria-label="Role"><option value="">All roles</option><option value="admin">Admin</option><option value="editor">Editor</option><option value="qc">QC</option></select>
        <button className="btn-primary">Filter</button>
      </form>
      {loading && !data && <Loading />}
      {error && <ErrorBox error={error} />}
      {data && (
        <div className="card overflow-x-auto">
          {!data.length ? <Empty>No users found.</Empty> : (
            <table className="table">
              <thead><tr><th>Name</th><th>Role</th><th>Since</th><th>Status</th><th></th></tr></thead>
              <tbody>{data.map((u) => (
                <tr key={u.id}><td><b>{u.name}</b>{u.id === me.id && <span className="ml-1 text-xs muted">(you)</span>}<div className="text-xs muted">{u.email}</div></td><td>{ROLE_LABELS[u.role]}</td><td>{dateOnly(u.createdAt)}</td><td><ActiveBadge active={u.isActive} /></td>
                  <td className="whitespace-nowrap text-right"><Link className="btn-outline !py-1 mr-2" href={`/users/${u.id}/edit`}>Edit</Link>{u.isActive && <button className="btn-outline !py-1 mr-2" disabled={reset.busy} onClick={() => reset.make(u)}>Reset link</button>}{u.id !== me.id && <button className="btn-outline !py-1" onClick={() => toggle(u)}>{u.isActive ? "Deactivate" : "Activate"}</button>}</td></tr>
              ))}</tbody>
            </table>
          )}
        </div>
      )}
      {reset.modal}
    </>
  );
}
