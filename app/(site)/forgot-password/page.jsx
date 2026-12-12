"use client";
// Forgot password: the person enters their email → POST /api/password/forgot. The answer is always the same
// (it never says whether the email is registered). The company then sends a one-time link (see lib/passwordReset.js).
import Link from "next/link";
import { useState } from "react";
import { MailCheck } from "lucide-react";
import { api } from "@/lib/client/api";
import { useSubmit } from "@/lib/client/hooks";
import { Field } from "@/components/ui";
import { BrandMark } from "@/components/AppShell";

const CONTACT = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(null);
  const { submit, errors, busy } = useSubmit();

  const onSubmit = submit(async () => {
    const r = await api("/api/password/forgot", { method: "POST", body: { email } });
    setDone(r.message);
  });

  if (done) {
    return (
      <div className="px-4">
        <div className="glass laser-border mx-auto my-16 max-w-lg rounded-3xl p-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-mint-100 text-brand-dark"><MailCheck size={26} /></div>
          <h1 className="text-2xl font-extrabold">Request received</h1>
          <p className="mt-3 text-ink/75">{done}</p>
          {CONTACT && <p className="mt-2 text-sm muted">No link yet? Write to <a className="link" href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>}
          <div className="mt-6 flex justify-center"><Link href="/login" className="btn-primary !rounded-full">Back to sign in</Link></div>
        </div>
      </div>
    );
  }

  return (
    <div className="px-4">
      <form onSubmit={onSubmit} className="glass laser-border mx-auto mt-14 max-w-md rounded-3xl p-7" noValidate>
        <div className="mb-4 flex justify-center"><BrandMark size={46} /></div>
        <h1 className="text-center text-2xl font-extrabold">Forgot your password?</h1>
        <p className="mb-5 mt-1 text-center text-sm muted">Enter the email you sign in with. You will get a link to choose a new password.</p>
        <Field label="Email" name="email" errors={errors} className="mb-5">
          <input id="email" type="email" className="input" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        <button className="btn-primary w-full" disabled={busy}>{busy ? "Sending…" : "Ask for a reset link"}</button>
        <p className="mt-5 text-center text-sm muted">Remembered it? <Link href="/login" className="link">Sign in</Link></p>
      </form>
    </div>
  );
}
