"use client";
// One client (Admin): details, portal logins (add / reset password / switch on-off) and its orders.
import Link from "next/link";
import { use, useState } from "react";
import toast from "react-hot-toast";
import { api } from "@/lib/client/api";
import { useApi, useSubmit } from "@/lib/client/hooks";
import { dateOnly } from "@/lib/client/format";
import { PageHeader, Loading, ErrorBox, Empty, ActiveBadge, Modal, Field } from "@/components/ui";
import OrderTable from "@/components/OrderTable";
import { useResetLink } from "@/components/ResetLink";

export default function ClientPage({ params }) {
  const { id } = use(params);
  const { data, error, loading, reload } = useApi(`/api/clients/${id}`);
  const [confirm, setConfirm] = useState(null); // { text, path }
  const [reset, setReset] = useState(null); // login
  const [pw, setPw] = useState({ password: "", passwordConfirmation: "" });
  const { submit, errors, busy } = useSubmit();
  const resetLink = useResetLink();

  if (loading && !data) return <Loading />;
  if (error) return <ErrorBox error={error} />;
  const { client: c, logins, orders } = data;

  const doConfirm = async () => {
    try { const r = await api(confirm.path, { method: "POST" }); toast.success(r.message); setConfirm(null); reload(); } catch (e) { toast.error(e.message); }
  };
  const onReset = submit(async () => {
    const r = await api(`/api/clients/${c.id}/logins/${reset.id}/password`, { method: "POST", body: pw });
    toast.success(r.message);
    setReset(null);
    setPw({ password: "", passwordConfirmation: "" });
  });

  return (
    <>
      <PageHeader title={c.name} sub={[c.country, c.email].filter(Boolean).join(" · ")}>
        <Link href={`/clients/${c.id}/edit`} className="btn-outline">Edit</Link>
        <button className={c.isActive ? "btn-outline !text-red-600" : "btn-success"} onClick={() => setConfirm({ text: c.isActive ? `Deactivate ${c.name}? Its portal logins are switched off too and it cannot receive new orders.` : `Activate ${c.name} again? Its portal logins are switched on too.`, path: `/api/clients/${c.id}/toggle`, button: c.isActive ? "Deactivate" : "Activate" })}>{c.isActive ? "Deactivate" : "Activate"}</button>
      </PageHeader>
      <div className="mb-5 grid gap-5 lg:grid-cols-3">
        <div className="card p-5 text-sm">
          <div className="mb-2"><ActiveBadge active={c.isActive} /></div>
          <div className="py-1"><span className="muted">Phone:</span> {c.phone || "—"}</div>
          <div className="py-1"><span className="muted">Time zone:</span> {c.timezone || "—"}</div>
          <div className="py-1"><span className="muted">Client since:</span> {dateOnly(c.createdAt)}</div>
          {c.notes && <p className="mt-2 whitespace-pre-wrap">{c.notes}</p>}
        </div>
        <div className="card lg:col-span-2">
          <div className="card-head">Portal logins {c.isActive && <Link href={`/clients/${c.id}/logins/new`} className="btn-primary !py-1">Add login</Link>}</div>
          {!logins.length ? <Empty>No portal logins. The client cannot sign in yet.</Empty> : (
            <table className="table"><tbody>{logins.map((l) => (
              <tr key={l.id}><td><b>{l.name}</b><div className="text-xs muted">{l.email}</div></td><td><ActiveBadge active={l.isActive} />{l.signupStatus !== "approved" && <Link href="/signups" className="ml-1 text-xs font-semibold text-amber-700">{l.signupStatus === "pending" ? "Sign-up waiting" : "Sign-up declined"}</Link>}</td>
                <td className="whitespace-nowrap text-right">
                  {l.isActive && l.signupStatus === "approved" && <button className="btn-outline !py-1 mr-2" disabled={resetLink.busy} onClick={() => resetLink.make(l)}>Reset link</button>}<button className="btn-outline !py-1 mr-2" onClick={() => setReset(l)}>Set password</button>
                  <button className="btn-outline !py-1" disabled={!c.isActive && !l.isActive} onClick={() => setConfirm({ text: `${l.isActive ? "Switch off" : "Switch on"} the login of ${l.name}?`, path: `/api/clients/${c.id}/logins/${l.id}/toggle`, button: l.isActive ? "Switch off" : "Switch on" })}>{l.isActive ? "Switch off" : "Switch on"}</button>
                </td></tr>
            ))}</tbody></table>
          )}
        </div>
      </div>
      <div className="card"><div className="card-head">Orders <span className="text-sm font-normal muted">{orders.length}</span></div><OrderTable orders={orders} /></div>

      <Modal title="Please confirm" open={!!confirm} onClose={() => setConfirm(null)}>
        {confirm && <><p className="text-sm">{confirm.text}</p><div className="mt-4 flex justify-end gap-2"><button className="btn-outline" onClick={() => setConfirm(null)}>Back</button><button className="btn-primary" onClick={doConfirm}>{confirm.button}</button></div></>}
      </Modal>
      <Modal title={reset ? `New password for ${reset.name}` : ""} open={!!reset} onClose={() => setReset(null)}>
        <form onSubmit={onReset} noValidate>
          <Field label="New password *" name="password" errors={errors} help="At least 8 characters with a letter and a number." className="mb-3"><input id="password" type="password" autoComplete="new-password" className="input" value={pw.password} onChange={(e) => setPw({ ...pw, password: e.target.value })} /></Field>
          <Field label="Confirm *" name="passwordConfirmation" errors={errors} className="mb-4"><input id="passwordConfirmation" type="password" autoComplete="new-password" className="input" value={pw.passwordConfirmation} onChange={(e) => setPw({ ...pw, passwordConfirmation: e.target.value })} /></Field>
          <div className="flex justify-end gap-2"><button type="button" className="btn-outline" onClick={() => setReset(null)}>Back</button><button className="btn-primary" disabled={busy}>Save password</button></div>
        </form>
      </Modal>
      {resetLink.modal}
    </>
  );
}
