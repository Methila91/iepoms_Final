"use client";
// Add / edit a staff user (Admin). POST /api/users or PUT /api/users/{id}. Clients get logins on their client page.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { api } from "@/lib/client/api";
import { useApi, useSubmit } from "@/lib/client/hooks";
import { Field, Loading, ErrorBox } from "@/components/ui";

export default function UserForm({ userId }) {
  const router = useRouter();
  const { data, error } = useApi(userId ? `/api/users/${userId}` : null, { live: false });
  const [f, setF] = useState({ name: "", email: "", role: "editor", password: "", passwordConfirmation: "" });
  const [ready, setReady] = useState(!userId);
  const { submit, errors, busy } = useSubmit();
  useEffect(() => { if (data && !ready) { setF({ name: data.name, email: data.email, role: data.role, password: "", passwordConfirmation: "" }); setReady(true); } }, [data, ready]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const onSubmit = submit(async () => {
    const r = userId ? await api(`/api/users/${userId}`, { method: "PUT", body: f }) : await api("/api/users", { method: "POST", body: f });
    toast.success(r.message);
    router.push("/users");
  });
  if (error) return <ErrorBox error={error} />;
  if (!ready) return <Loading />;
  return (
    <form onSubmit={onSubmit} className="card grid max-w-xl gap-4 p-5" noValidate>
      <Field label="Name *" name="name" errors={errors}><input id="name" className="input" value={f.name} onChange={set("name")} /></Field>
      <Field label="Email *" name="email" errors={errors}><input id="email" type="email" autoComplete="off" className="input" value={f.email} onChange={set("email")} /></Field>
      <Field label="Role *" name="role" errors={errors}>
        <select id="role" className="input" value={f.role} onChange={set("role")}><option value="admin">Admin / Manager</option><option value="editor">Editor</option><option value="qc">QC</option></select>
      </Field>
      <Field label={userId ? "New password (leave empty to keep)" : "Password *"} name="password" errors={errors} help="At least 8 characters with a letter and a number."><input id="password" type="password" autoComplete="new-password" className="input" value={f.password} onChange={set("password")} /></Field>
      <Field label="Confirm password" name="passwordConfirmation" errors={errors}><input id="passwordConfirmation" type="password" autoComplete="new-password" className="input" value={f.passwordConfirmation} onChange={set("passwordConfirmation")} /></Field>
      <div className="flex justify-end gap-2"><button type="button" className="btn-outline" onClick={() => router.back()}>Cancel</button><button className="btn-primary" disabled={busy}>{busy ? "Saving…" : userId ? "Save changes" : "Create user"}</button></div>
    </form>
  );
}
