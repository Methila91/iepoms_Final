"use client";
// Sign in. One form for everyone: the backend checks the password and the account's role decides
// where the user lands (Admin/Editor/QC → dashboard, Client → portal).
import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { api } from "@/lib/client/api";
import { useSubmit } from "@/lib/client/hooks";
import { useSession } from "@/components/Providers";
import { homeFor } from "@/components/AppShell";
import { Field } from "@/components/ui";
import { BrandMark } from "@/components/AppShell";
import { LaserBeams } from "@/components/Effects";

// Quick demo sign-in buttons (demo data only). Hide them with NEXT_PUBLIC_DEMO_LOGINS="false" in .env.
const DEMO = process.env.NEXT_PUBLIC_DEMO_LOGINS === "false" ? [] : [
  ["Admin", "admin@iepoms.test"], ["Editor", "editor1@iepoms.test"], ["QC", "qc1@iepoms.test"], ["Client", "client1@iepoms.test"],
];

function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { submit, errors, busy } = useSubmit();
  const { refresh } = useSession();
  const router = useRouter();
  const next = useSearchParams().get("next");
  const [notice, setNotice] = useState("");

  const onSubmit = submit(async () => {
    setNotice("");
    let r;
    try {
      r = await api("/api/login", { method: "POST", body: { email, password } });
    } catch (e) {
      if (e.status === 403) setNotice(e.message); // e.g. account waiting for approval
      throw e;
    }
    await refresh();
    toast.success(`Welcome, ${r.user.name}!`);
    // Only follow "next" if it is a local address the role may open (the guard re-checks anyway).
    router.replace(next && next.startsWith("/") && !next.startsWith("//") ? next : homeFor(r.user));
  });

  return (
    <form onSubmit={onSubmit} className="glass laser-border relative mx-auto mt-14 max-w-md overflow-hidden rounded-3xl p-7" noValidate>
      <LaserBeams />
      <div className="relative">
      <div className="mb-4 flex justify-center"><BrandMark size={46} /></div>
      <h1 className="text-center text-2xl font-extrabold">Welcome back</h1>
      <p className="mb-5 mt-1 text-center text-sm muted">Staff and clients use the same sign-in page.</p>
      {notice && <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm" role="alert">{notice}</div>}
      <Field label="Email" name="email" errors={errors} className="mb-4">
        <input id="email" type="email" className="input" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </Field>
      <Field label="Password" name="password" errors={errors} className="mb-1">
        <input id="password" type="password" className="input" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
      </Field>
      <div className="mb-4 text-right"><Link href="/forgot-password" className="link text-sm">Forgot password?</Link></div>
      <button className="btn-primary w-full" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      <p className="mt-5 text-center text-sm muted">New client? <Link href="/register" className="link">Create an account</Link></p>
      {DEMO.length > 0 && (
        <div className="mt-5 border-t border-mint-200 pt-4">
          <div className="mb-2 text-center text-xs font-semibold uppercase tracking-wide muted">Demo accounts (password Demo@1234)</div>
          <div className="grid grid-cols-4 gap-2">
            {DEMO.map(([role, mail]) => (
              <button key={role} type="button" className="btn-outline !px-2 !py-1.5 text-xs" onClick={() => { setEmail(mail); setPassword("Demo@1234"); }}>{role}</button>
            ))}
          </div>
          <p className="mt-2 text-center text-[11px] muted">One browser window = one signed-in user. To use two roles at the same time, open the second in a private window or another browser.</p>
        </div>
      )}
      </div>
    </form>
  );
}

export default function LoginPage() {
  return <div className="px-4"><Suspense><LoginForm /></Suspense></div>;
}
