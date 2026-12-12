"use client";
// Create a portal login for a client company (Admin). POST /api/clients/{id}/logins
import { use, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { api } from "@/lib/client/api";
import { useSubmit } from "@/lib/client/hooks";
import { PageHeader, Field } from "@/components/ui";

export default function NewLoginPage({ params }) {
  const { id } = use(params);
  const router = useRouter();
  const [f, setF] = useState({ name: "", email: "", password: "", passwordConfirmation: "" });
  const { submit, errors, busy } = useSubmit();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const onSubmit = submit(async () => {
    const r = await api(`/api/clients/${id}/logins`, { method: "POST", body: f });
    toast.success(r.message);
    router.push(`/clients/${id}`);
  });
  return (
    <>
      <PageHeader title="Add portal login" sub="The person signs in on the normal sign-in page and sees only this client's orders." />
      <form onSubmit={onSubmit} className="card grid max-w-xl gap-4 p-5" noValidate>
        <Field label="Name *" name="name" errors={errors}><input id="name" className="input" value={f.name} onChange={set("name")} /></Field>
        <Field label="Email *" name="email" errors={errors}><input id="email" type="email" className="input" autoComplete="off" value={f.email} onChange={set("email")} /></Field>
        <Field label="Password *" name="password" errors={errors} help="At least 8 characters with a letter and a number."><input id="password" type="password" autoComplete="new-password" className="input" value={f.password} onChange={set("password")} /></Field>
        <Field label="Confirm password *" name="passwordConfirmation" errors={errors}><input id="passwordConfirmation" type="password" autoComplete="new-password" className="input" value={f.passwordConfirmation} onChange={set("passwordConfirmation")} /></Field>
        <div className="flex justify-end gap-2"><button type="button" className="btn-outline" onClick={() => router.back()}>Cancel</button><button className="btn-primary" disabled={busy}>Create login</button></div>
      </form>
    </>
  );
}
