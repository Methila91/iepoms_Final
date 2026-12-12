"use client";
// Change my password — POST /api/account/password {currentPassword, password, passwordConfirmation}
import { useState } from "react";
import toast from "react-hot-toast";
import { api } from "@/lib/client/api";
import { useSubmit } from "@/lib/client/hooks";
import { PageHeader, Field } from "@/components/ui";

const EMPTY = { currentPassword: "", password: "", passwordConfirmation: "" };

export default function PasswordPage() {
  const [f, setF] = useState(EMPTY);
  const { submit, errors, busy } = useSubmit();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const onSubmit = submit(async () => {
    const r = await api("/api/account/password", { method: "POST", body: f });
    toast.success(r.message);
    setF(EMPTY);
  });
  return (
    <>
      <PageHeader title="Change password" />
      <form onSubmit={onSubmit} className="card grid max-w-md gap-4 p-5" noValidate>
        <Field label="Current password *" name="currentPassword" errors={errors}><input id="currentPassword" type="password" autoComplete="current-password" className="input" value={f.currentPassword} onChange={set("currentPassword")} /></Field>
        <Field label="New password *" name="password" errors={errors} help="At least 8 characters with a letter and a number."><input id="password" type="password" autoComplete="new-password" className="input" value={f.password} onChange={set("password")} /></Field>
        <Field label="Confirm new password *" name="passwordConfirmation" errors={errors}><input id="passwordConfirmation" type="password" autoComplete="new-password" className="input" value={f.passwordConfirmation} onChange={set("passwordConfirmation")} /></Field>
        <button className="btn-primary" disabled={busy}>{busy ? "Saving…" : "Change password"}</button>
      </form>
    </>
  );
}
