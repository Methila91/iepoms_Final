"use client";
// Sign-ups (Admin) — GET /api/signups?status=pending|declined, POST /api/signups/{id}/approve | decline.
// New client accounts cannot sign in until they are approved here.
import { useState } from "react";
import toast from "react-hot-toast";
import { UserCheck, UserX } from "lucide-react";
import { api } from "@/lib/client/api";
import { useApi, useSubmit } from "@/lib/client/hooks";
import { dt } from "@/lib/client/format";
import { PageHeader, Loading, ErrorBox, Empty, Modal, Field } from "@/components/ui";

export default function SignupsPage() {
  const [status, setStatus] = useState("pending");
  const { data, error, loading, reload } = useApi(`/api/signups?status=${status}`);
  const [declining, setDeclining] = useState(null);
  const [reason, setReason] = useState("");
  const { submit, errors, busy } = useSubmit();

  const approve = async (u) => {
    try { const r = await api(`/api/signups/${u.id}/approve`, { method: "POST" }); toast.success(r.message); reload(); } catch (e) { toast.error(e.message); }
  };
  const onDecline = submit(async () => {
    const r = await api(`/api/signups/${declining.id}/decline`, { method: "POST", body: { reason } });
    toast.success(r.message);
    setDeclining(null);
    setReason("");
    reload();
  });

  return (
    <>
      <PageHeader title="Sign-ups" sub="People who created a client account on the website. They can sign in only after you approve them." />
      <div className="mb-4 flex gap-2">
        {[["pending", "Waiting"], ["declined", "Declined"]].map(([k, label]) => (
          <button key={k} onClick={() => setStatus(k)} className={`rounded-full px-4 py-1.5 text-sm font-semibold ${status === k ? "bg-brand text-white shadow" : "glass"}`}>
            {label}{data && <span className="ml-1 opacity-75">{data.counts[k]}</span>}
          </button>
        ))}
      </div>
      {loading && !data && <Loading />}
      {error && <ErrorBox error={error} />}
      {data && (
        <div className="card overflow-x-auto">
          {!data.rows.length ? <Empty>{status === "pending" ? "No sign-ups are waiting." : "No declined sign-ups."}</Empty> : (
            <table className="table">
              <thead><tr><th>Company</th><th>Person</th><th>Signed up</th>{status === "declined" && <th>Reason</th>}<th></th></tr></thead>
              <tbody>{data.rows.map((u) => (
                <tr key={u.id}>
                  <td><b>{u.client ? u.client.name : "—"}</b>{u.client && (u.client.country || u.client.phone) && <div className="text-xs muted">{[u.client.country, u.client.phone].filter(Boolean).join(" · ")}</div>}</td>
                  <td>{u.name}<div className="text-xs muted">{u.email}</div></td>
                  <td className="whitespace-nowrap text-xs">{dt(u.createdAt)}</td>
                  {status === "declined" && <td className="text-sm">{u.note}</td>}
                  <td className="whitespace-nowrap text-right">
                    <button className="btn-success !py-1 mr-2" onClick={() => approve(u)}><UserCheck size={15} /> Approve</button>
                    {status === "pending" && <button className="btn-outline !py-1 !text-rose-600" onClick={() => { setReason(""); setDeclining(u); }}><UserX size={15} /> Decline</button>}
                  </td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </div>
      )}
      <Modal title={declining ? `Decline ${declining.name}` : ""} open={!!declining} onClose={() => setDeclining(null)}>
        <form onSubmit={onDecline} noValidate>
          <Field label="Reason (the person sees it when trying to sign in) *" name="reason" errors={errors} help="At least 10 characters." className="mb-4">
            <textarea id="reason" rows={3} className="input" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2"><button type="button" className="btn-outline" onClick={() => setDeclining(null)}>Back</button><button className="btn-danger" disabled={busy}>Decline sign-up</button></div>
        </form>
      </Modal>
    </>
  );
}
