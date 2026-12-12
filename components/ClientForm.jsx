"use client";
// Add / edit a client company (Admin). POST /api/clients or PUT /api/clients/{id}.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { api } from "@/lib/client/api";
import { useApi, useSubmit } from "@/lib/client/hooks";
import { Field, Loading, ErrorBox } from "@/components/ui";

const EMPTY = { name: "", email: "", phone: "", country: "", timezone: "", notes: "" };

export default function ClientForm({ clientId }) {
  const router = useRouter();
  const { data, error } = useApi(clientId ? `/api/clients/${clientId}` : null, { live: false });
  const [f, setF] = useState(EMPTY);
  const [ready, setReady] = useState(!clientId);
  const { submit, errors, busy } = useSubmit();

  useEffect(() => {
    if (data && !ready) {
      const c = data.client;
      setF(Object.fromEntries(Object.keys(EMPTY).map((k) => [k, c[k] || ""])));
      setReady(true);
    }
  }, [data, ready]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const onSubmit = submit(async () => {
    const r = clientId ? await api(`/api/clients/${clientId}`, { method: "PUT", body: f }) : await api("/api/clients", { method: "POST", body: f });
    toast.success(r.message);
    router.push(`/clients/${r.id}`);
  });

  if (error) return <ErrorBox error={error} />;
  if (!ready) return <Loading />;
  return (
    <form onSubmit={onSubmit} className="card grid max-w-3xl gap-4 p-5 md:grid-cols-2" noValidate>
      <Field label="Client name *" name="name" errors={errors} className="md:col-span-2"><input id="name" className="input" maxLength={150} value={f.name} onChange={set("name")} /></Field>
      <Field label="Email" name="email" errors={errors}><input id="email" type="email" className="input" value={f.email} onChange={set("email")} /></Field>
      <Field label="Phone" name="phone" errors={errors}><input id="phone" className="input" value={f.phone} onChange={set("phone")} /></Field>
      <Field label="Country" name="country" errors={errors}><input id="country" className="input" value={f.country} onChange={set("country")} /></Field>
      <Field label="Time zone" name="timezone" errors={errors} help="For example Europe/London"><input id="timezone" className="input" value={f.timezone} onChange={set("timezone")} /></Field>
      <Field label="Notes" name="notes" errors={errors} className="md:col-span-2"><textarea id="notes" rows={3} className="input" value={f.notes} onChange={set("notes")} /></Field>
      <div className="flex justify-end gap-2 md:col-span-2">
        <button type="button" className="btn-outline" onClick={() => router.back()}>Cancel</button>
        <button className="btn-primary" disabled={busy}>{busy ? "Saving…" : clientId ? "Save changes" : "Add client"}</button>
      </div>
    </form>
  );
}
