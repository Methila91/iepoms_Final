"use client";
// Header and footer of the public pages (home, Our Work, sign in, sign up). Original light-mint design.
// Contact details in the footer come from lib/siteContent.js.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X, Mail, Phone, MapPin } from "lucide-react";
import { useSession } from "@/components/Providers";
import { BrandMark, homeFor } from "@/components/AppShell";
import { useApi } from "@/lib/client/hooks";

const COMPANY = process.env.NEXT_PUBLIC_COMPANY_NAME || "IEPOMS";
const LINKS = [["/#services", "Services"], ["/work", "Our work"], ["/#how", "How it works"], ["/#contact", "Contact"]];

export function SiteHeader() {
  const { user } = useSession();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-30 px-3 pt-3">
      <div className="glass mx-auto flex max-w-6xl items-center gap-3 rounded-2xl px-4 py-2.5">
        <Link href="/" className="flex items-center gap-2.5 font-extrabold tracking-tight"><BrandMark /><span>{COMPANY}</span></Link>
        <nav className="ml-6 hidden items-center gap-1 text-sm font-medium md:flex">
          {LINKS.map(([href, label]) => (
            <Link key={href} href={href} className={`rounded-full px-3 py-1.5 transition hover:bg-mint-100 ${pathname === href ? "text-brand-dark" : ""}`}>{label}</Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {user ? (
            <Link href={homeFor(user)} className="btn-primary !rounded-full">{user.role === "client" ? "My orders" : "Dashboard"}</Link>
          ) : (
            <>
              <Link href="/login" className="rounded-full px-3 py-1.5 text-sm font-semibold hover:bg-mint-100">Sign in</Link>
              <Link href="/register" className="btn-primary !rounded-full max-sm:hidden">Create account</Link>
            </>
          )}
          <button className="md:hidden" onClick={() => setOpen(!open)} aria-label="Menu">{open ? <X /> : <Menu />}</button>
        </div>
      </div>
      {open && (
        <nav className="glass mx-auto mt-2 grid max-w-6xl rounded-2xl p-2 text-sm font-medium md:hidden">
          {LINKS.map(([href, label]) => <Link key={href} href={href} onClick={() => setOpen(false)} className="rounded-xl px-3 py-2 hover:bg-mint-100">{label}</Link>)}
          {!user && <Link href="/register" onClick={() => setOpen(false)} className="rounded-xl px-3 py-2 hover:bg-mint-100">Create account</Link>}
        </nav>
      )}
    </header>
  );
}

export function SiteFooter() {
  const { data } = useApi("/api/public/site", { live: false });
  const s = data ? data.settings : {};
  return (
    <footer id="contact" className="relative mt-20 overflow-hidden">
      <div className="laser-line opacity-80" />
      <div className="bg-white/60 backdrop-blur-md">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 md:grid-cols-3">
          <div>
            <div className="flex items-center gap-2.5 font-extrabold"><BrandMark /> {COMPANY}</div>
            <p className="mt-3 text-sm muted">Image Editing Project &amp; Order Management System – order, follow and receive your edited images online.</p>
          </div>
          <div className="text-sm">
            <div className="mb-2 font-semibold">Contact</div>
            {s.contactEmail && <a className="flex items-center gap-2 py-1 hover:text-brand-dark" href={`mailto:${s.contactEmail}`}><Mail size={15} /> {s.contactEmail}</a>}
            {s.contactPhone && <a className="flex items-center gap-2 py-1 hover:text-brand-dark" href={`tel:${s.contactPhone.replace(/\s/g, "")}`}><Phone size={15} /> {s.contactPhone}</a>}
            {s.contactAddress && <div className="flex items-start gap-2 py-1"><MapPin size={15} className="mt-0.5 shrink-0" /> {s.contactAddress}</div>}
            {!s.contactEmail && !s.contactPhone && !s.contactAddress && <div className="muted">Contact details can be added in lib/siteContent.js.</div>}
          </div>
          <div className="text-sm">
            <div className="mb-2 font-semibold">Clients</div>
            <Link className="block py-1 hover:text-brand-dark" href="/register">Create an account</Link>
            <Link className="block py-1 hover:text-brand-dark" href="/login">Sign in</Link>
            <Link className="block py-1 hover:text-brand-dark" href="/work">See our work</Link>
          </div>
        </div>
        <div className="border-t border-mint-200/70 py-4 text-center text-xs muted">© {new Date().getFullYear()} {COMPANY}</div>
      </div>
    </footer>
  );
}
