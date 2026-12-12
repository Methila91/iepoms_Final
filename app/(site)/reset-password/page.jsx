"use client";
// Choose a new password from a one-time link: /reset-password?token=…
// GET /api/password/reset checks the link first; POST saves the new password (all old sign-ins end).
import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { KeyRound } from "lucide-react";
import { api } from "@/lib/client/api";
import { useApi, useSubmit } from "@/lib/client/hooks";
import { Field, Loading } from "@/components/ui";
import { BrandMark } from "@/components/AppShell";

function ResetForm() {
  const token = useSearchParams().get("token") || "";
  const { data, error, loading } = useApi(`/api/password/reset?token=${encodeURIComponent(token)}`, { live: false });
  const [f, setF] = useState({ password: "", passwordConfirmation: "" });
  const [done, setDone] = useState(null);
  const { submit, errors, busy } = useSubmit();

  const onSubmit = submit(async () => {
    const r = await api("/api/password/reset", { method: "POST", body: { token, ...f } });
    setDone(r.message);
  });

  const box = "glass laser-border mx-auto my-16 max-w-md rounded-3xl p-8 text-center";
  if (loading && !data && !error) return <Loading text="Checking the link…" />;
  if (error) {
    return (
      <div className={box}>
        <h1 className="text-2xl font-extrabold">Link not usable</h1>
        <p className="mt-3 text-ink/75">{error.message}</p>
        <div className="mt-6 flex justify-center gap-3"><Link href="/forgot-password" className="btn-primary !rounded-full">Ask for a new link</Link><Link href="/login" className="btn-outline !rounded-full">Sign in</Link></div>
      </div>
    );
  }
  if (done) {
    return (
      <div className={box}>
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-mint-100 text-brand-dark"><KeyRound size={26} /></div>
        <h1 className="text-2xl font-extrabold">Password changed</h1>
        <p className="mt-3 text-ink/75">{done}</p>
        <div className="mt-6 flex justify-center"><Link href="/login" className="btn-primary !rounded-full">Go to sign in</Link></div>
      </div>
    );
  }
  return (
    <form onSubmit={onSubmit} className="glass laser-border mx-auto mt-14 max-w-md rounded-3xl p-7" noValidate>
      <div className="mb-4 flex justify-center"><BrandMark size={46} /></div>
      <h1 className="text-center text-2xl font-extrabold">Choose a new password</h1>
      <p className="mb-5 mt-1 text-center text-sm muted">Hi {data.name}, this is for the account <b>{data.email}</b>.</p>
      <Field label="New password" name="password" errors={errors} help="At least 8 characters with a letter and a number." className="mb-4">
        <input id="password" type="password" className="input" autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
      </Field>
      <Field label="Confirm new password" name="passwordConfirmation" errors={errors} className="mb-5">
        <input id="passwordConfirmation" type="password" className="input" autoComplete="new-password" value={f.passwordConfirmation} onChange={(e) => setF({ ...f, passwordConfirmation: e.target.value })} />
      </Field>
      <button className="btn-primary w-full" disabled={busy}>{busy ? "Saving…" : "Save new password"}</button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return <div className="px-4"><Suspense><ResetForm /></Suspense></div>;
}
