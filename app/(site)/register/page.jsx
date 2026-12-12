"use client";
// Client sign-up. The account is created switched off and waits for an Admin to approve it
// (Admin → Sign-ups). After approval the person signs in normally.
import Link from "next/link";
import { useState } from "react";
import { Hourglass } from "lucide-react";
import { api } from "@/lib/client/api";
import { useSubmit } from "@/lib/client/hooks";
import { Field } from "@/components/ui";
import { BrandMark } from "@/components/AppShell";

const EMPTY = { company: "", name: "", email: "", phone: "", country: "", password: "", passwordConfirmation: "", website: "" };

export default function RegisterPage() {
  const [f, setF] = useState(EMPTY);
  const [done, setDone] = useState(null);
  const { submit, errors, busy } = useSubmit();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const onSubmit = submit(async () => {
    const r = await api("/api/register", { method: "POST", body: f });
    setDone(r.message);
  });

  if (done) {
    return (
      <div className="px-4">
        <div className="glass laser-border mx-auto my-16 max-w-lg rounded-3xl p-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-mint-100 text-brand-dark"><Hourglass size={26} /></div>
          <h1 className="text-2xl font-extrabold">Thank you for signing up</h1>
          <p className="mt-3 text-ink/75">{done}</p>
          <p className="mt-2 text-sm muted">Use the email <b>{f.email}</b> and your password to sign in after approval.</p>
          <div className="mt-6 flex justify-center gap-3"><Link href="/work" className="btn-outline !rounded-full">See our work</Link><Link href="/login" className="btn-primary !rounded-full">Go to sign in</Link></div>
        </div>
      </div>
    );
  }

  return (
    <div className="px-4">
      <form onSubmit={onSubmit} className="glass laser-border mx-auto my-12 max-w-xl rounded-3xl p-7" noValidate>
        <div className="mb-3 flex justify-center"><BrandMark size={46} /></div>
        <h1 className="text-center text-2xl font-extrabold">Create a client account</h1>
        <p className="mb-5 mt-1 text-center text-sm muted">For studios and businesses that send images for editing. New accounts are checked by our team before the first sign-in.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Company or studio name *" name="company" errors={errors} className="sm:col-span-2"><input id="company" className="input" value={f.company} onChange={set("company")} /></Field>
          <Field label="Your name *" name="name" errors={errors}><input id="name" className="input" value={f.name} onChange={set("name")} /></Field>
          <Field label="Email *" name="email" errors={errors}><input id="email" type="email" className="input" autoComplete="username" value={f.email} onChange={set("email")} /></Field>
          <Field label="Phone" name="phone" errors={errors}><input id="phone" className="input" value={f.phone} onChange={set("phone")} /></Field>
          <Field label="Country" name="country" errors={errors}><input id="country" className="input" value={f.country} onChange={set("country")} /></Field>
          <Field label="Password *" name="password" errors={errors} help="At least 8 characters with a letter and a number."><input id="password" type="password" className="input" autoComplete="new-password" value={f.password} onChange={set("password")} /></Field>
          <Field label="Confirm password *" name="passwordConfirmation" errors={errors}><input id="passwordConfirmation" type="password" className="input" autoComplete="new-password" value={f.passwordConfirmation} onChange={set("passwordConfirmation")} /></Field>
          {/* Hidden from people; bots fill it in and are refused. */}
          <input type="text" tabIndex={-1} autoComplete="off" className="hidden" value={f.website} onChange={set("website")} aria-hidden="true" />
        </div>
        <button className="btn-primary mt-6 w-full !py-3" disabled={busy}>{busy ? "Creating…" : "Create account"}</button>
        <p className="mt-5 text-center text-sm muted">Already have an account? <Link href="/login" className="link">Sign in</Link></p>
      </form>
    </div>
  );
}
