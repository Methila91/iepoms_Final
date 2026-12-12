"use client";
// The frame around every signed-in page:
// - checks that someone is signed in and that their role may open this address;
// - staff get a left sidebar (like GoCart's admin/seller panels), clients get a top bar;
// - notification bell with pop-ups for new notifications (checked every few seconds);
// - "Live" light (green = backend + database answer) that opens the API activity panel;
// - Ctrl+K quick search; sign-out.
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import {
  Bell, ChartColumn, CalendarDays, ClipboardCheck, ClipboardList, FileText, House, SquareKanban, LogOut, Menu, Plus,
  Search, ShieldCheck, Tags, Users, Building2, X, KeyRound, Aperture, UserCheck, Star,
} from "lucide-react";
import { useSession } from "@/components/Providers";
import { api, activity } from "@/lib/client/api";
import { LIVE_SECONDS } from "@/lib/client/hooks";
import { ROLE_LABELS, relTime } from "@/lib/client/format";
import { Loading } from "@/components/ui";

const STAFF = ["admin", "editor", "qc"];

/** Which roles may open which address (the backend checks again on every request). */
function allowedRoles(path) {
  if (path.startsWith("/portal")) return ["client"];
  if (/^\/orders\/new$/.test(path) || /^\/orders\/\d+\/edit$/.test(path)) return ["admin"];
  if (["/clients", "/services", "/users", "/reports", "/audit", "/signups", "/reviews"].some((p) => path === p || path.startsWith(`${p}/`))) return ["admin"];
  if (path.startsWith("/tasks")) return ["editor"];
  if (path.startsWith("/qc")) return ["qc"];
  if (["/dashboard", "/orders", "/board", "/calendar"].some((p) => path === p || path.startsWith(`${p}/`))) return STAFF;
  return ["admin", "editor", "qc", "client"]; // notifications, account
}

export const homeFor = (user) => (!user ? "/login" : user.role === "client" ? "/portal" : "/dashboard");

/** IEPOMS logo: an original mark (a lens with a mint laser ring), not the company's logo. */
export function BrandMark({ size = 34 }) {
  return (
    <span className="laser-border relative inline-flex shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-brand to-[#0b7f8f] text-white shadow-[0_6px_16px_-6px_rgba(15,185,141,.8)]" style={{ width: size, height: size }} aria-hidden="true">
      <Aperture size={Math.round(size * 0.58)} strokeWidth={2.2} />
    </span>
  );
}

function navFor(role) {
  const items = [{ name: "Dashboard", href: "/dashboard", icon: House }];
  if (role === "editor") items.push({ name: "My Tasks", href: "/tasks", icon: ClipboardList });
  if (role === "qc") items.push({ name: "QC Queue", href: "/qc", icon: ClipboardCheck });
  items.push(
    { name: "Workflow Board", href: "/board", icon: SquareKanban },
    { name: role === "admin" ? "Orders" : role === "editor" ? "My Orders" : "Reviewed Orders", href: "/orders", icon: FileText },
    { name: "Deadline Calendar", href: "/calendar", icon: CalendarDays },
  );
  if (role === "admin") {
    items.push(
      { section: "Management" },
      { name: "Clients", href: "/clients", icon: Building2 },
      { name: "Services", href: "/services", icon: Tags },
      { name: "Sign-ups", href: "/signups", icon: UserCheck },
      { name: "Staff Users", href: "/users", icon: Users },
      { section: "Insights" },
      { name: "Reports", href: "/reports", icon: ChartColumn },
      { name: "Client reviews", href: "/reviews", icon: Star },
      { name: "Audit Log", href: "/audit", icon: ShieldCheck },
    );
  }
  return items;
}

/* ------------------------------------------------------------------ bell + live light */

function useLiveStatus(user) {
  const [summary, setSummary] = useState({ unread: 0, latest: [] });
  const [health, setHealth] = useState(null);
  const [online, setOnline] = useState(true);
  const seen = useRef(null);

  const check = useCallback(async (background) => {
    try {
      const h = await api("/api/health", { background });
      setHealth(h);
      const s = await api("/api/notifications/summary", { background });
      // A browser keeps ONE sign-in for all its tabs. If someone signed in as another user in another tab,
      // this tab is now that user too: reload so it shows the right menus instead of "Access denied".
      if (user && s.userId !== user.id) {
        toast("You signed in as another user in another tab. This tab is switching to that account.", { id: "switched", icon: "🔄" });
        setTimeout(() => window.location.reload(), 1200);
        return;
      }
      if (seen.current === null) {
        seen.current = new Set(s.latest.map((n) => n.id)); // what existed when the app opened: no pop-ups
      } else {
        s.latest.filter((n) => !seen.current.has(n.id) && !n.isRead).slice(0, 3).reverse().forEach((n) => {
          toast(n.title, { icon: "🔔", duration: 7000 });
        });
        s.latest.forEach((n) => seen.current.add(n.id));
      }
      setSummary(s);
      setOnline(true);
    } catch (e) {
      if (e.status === 0) setOnline(false);
      if (e.status === 401) window.location.href = "/login";
    }
  }, [user]);

  useEffect(() => {
    if (!user) return undefined;
    check(false);
    const t = setInterval(() => { if (!document.hidden) check(true); }, LIVE_SECONDS * 1000);
    const onFocus = () => check(true); // coming back to this tab: check at once who is signed in
    window.addEventListener("focus", onFocus);
    return () => { clearInterval(t); window.removeEventListener("focus", onFocus); };
  }, [user, check]);

  const wasOnline = useRef(true);
  useEffect(() => {
    if (!online && wasOnline.current) toast.error("Connection lost: the server cannot be reached. Retrying…", { id: "conn", duration: Infinity });
    if (online && !wasOnline.current) toast.success("Connection to the server is back.", { id: "conn" });
    wasOnline.current = online;
  }, [online]);

  return { summary, health, online, check };
}

function Bell_({ summary, onChange }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const readAll = async () => { await api("/api/notifications/read-all", { method: "POST" }); onChange(); };
  const openOne = async (n) => {
    setOpen(false);
    api(`/api/notifications/${n.id}/read`, { method: "POST" }).then(onChange).catch(() => {});
    router.push(n.link || "/notifications");
  };
  return (
    <div className="relative">
      <button className="relative flex h-9 w-9 items-center justify-center rounded-full border border-mint-200 bg-white/80 hover:border-brand" onClick={() => setOpen(!open)} aria-label={`Notifications${summary.unread ? `, ${summary.unread} unread` : ""}`}>
        <Bell size={18} />
        {summary.unread > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-red-600 px-1.5 text-[10px] font-bold text-white">{summary.unread > 99 ? "99+" : summary.unread}</span>}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-80 overflow-hidden rounded-xl border border-slate-200 bg-white text-ink shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2 text-sm font-semibold">
            Notifications {summary.unread > 0 && <button className="text-xs text-brand" onClick={readAll}>Mark all read</button>}
          </div>
          {summary.latest.length === 0 && <div className="p-4 text-sm muted">No notifications yet.</div>}
          {summary.latest.map((n) => (
            <button key={n.id} onClick={() => openOne(n)} className={`block w-full border-b border-slate-100 px-4 py-2 text-left text-sm hover:bg-slate-50 ${n.isRead ? "" : "bg-sky-50 font-medium"}`}>
              {n.title}<span className="block text-xs muted">{relTime(n.createdAt)}</span>
            </button>
          ))}
          <Link href="/notifications" onClick={() => setOpen(false)} className="block px-4 py-2 text-center text-sm font-semibold text-brand">View all</Link>
        </div>
      )}
    </div>
  );
}

function LiveLight({ online, health, onClick, dark }) {
  const dbOk = !health || health.database === "connected";
  const good = online && dbOk;
  return (
    <button onClick={onClick} title="Connection to the backend. Click to see the API activity." className={`flex h-9 items-center gap-2 rounded-full border px-3 text-xs font-bold ${dark ? "border-white/25 text-white" : "border-mint-200 bg-white/80"} ${good ? "" : "border-red-300 text-red-600"}`}>
      <span className={`h-2.5 w-2.5 rounded-full ${good ? "bg-emerald-500 ring-4 ring-emerald-500/20" : "bg-red-500 ring-4 ring-red-500/20"}`} />
      <span className="max-sm:hidden">{!online ? "Offline" : dbOk ? "Live" : "DB error"}</span>
    </button>
  );
}

/* ------------------------------------------------------------------ API activity panel */

function ApiPanel({ open, onClose, health, online }) {
  const [, setTick] = useState(0);
  const [showAuto, setShowAuto] = useState(false);
  useEffect(() => {
    const f = () => setTick((t) => t + 1);
    window.addEventListener("api:activity", f);
    return () => window.removeEventListener("api:activity", f);
  }, []);
  if (!open) return null;
  const rows = activity.filter((a) => showAuto || !a.auto).slice(0, 40);
  const color = { GET: "bg-brand", POST: "bg-emerald-600", PUT: "bg-amber-500", DELETE: "bg-red-600" };
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30" data-modal-open="1" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <aside className="h-full w-full max-w-md overflow-y-auto bg-white p-5 shadow-2xl">
        <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-bold">Frontend ↔ backend</h2><button onClick={onClose} aria-label="Close"><X /></button></div>
        <p className="mb-4 text-sm muted">Every screen is built from JSON answers of the backend API routes (<code>app/api/…/route.js</code>). Saved changes go to the backend, which writes MySQL through Prisma; other open screens pick them up within {LIVE_SECONDS} seconds.</p>
        <div className="mb-4 grid gap-1 rounded-lg bg-page p-3 text-sm">
          <div className="flex justify-between"><span className="muted">Connection</span><b className={online ? "text-emerald-600" : "text-red-600"}>{online ? "Connected" : "Cannot reach the server"}</b></div>
          <div className="flex justify-between"><span className="muted">Database (MySQL)</span><b>{health ? health.database : "checking…"}</b></div>
          <div className="flex justify-between"><span className="muted">Live check</span><span>every {LIVE_SECONDS} s</span></div>
        </div>
        <div className="mb-2 flex items-center justify-between text-sm">
          <b>Recent requests</b>
          <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={showAuto} onChange={(e) => setShowAuto(e.target.checked)} /> Show automatic checks</label>
        </div>
        <table className="w-full text-sm">
          <tbody>
            {rows.map((a, i) => (
              <tr key={i} className="border-b border-slate-100">
                <td className="py-1.5 pr-2 text-xs muted whitespace-nowrap">{a.at.toLocaleTimeString()}</td>
                <td className="pr-2"><span className={`rounded px-1.5 py-0.5 text-[10px] font-bold text-white ${color[a.method] || "bg-slate-500"}`}>{a.method}</span></td>
                <td className="break-all text-xs">{a.method === "GET" ? <a className="link" href={a.path} target="_blank" rel="noreferrer">{a.path}</a> : a.path}{a.auto && <span className="ml-1 rounded bg-slate-100 px-1 text-[10px]">auto</span>}</td>
                <td className={`text-xs font-bold ${a.status === 0 ? "text-red-600" : a.status >= 400 ? "text-amber-600" : "text-emerald-600"}`}>{a.status || "—"}</td>
                <td className="text-right text-xs muted">{a.ms} ms</td>
              </tr>
            ))}
            {!rows.length && <tr><td className="py-2 text-xs muted">No requests yet.</td></tr>}
          </tbody>
        </table>
        <p className="mt-3 text-xs muted">Click a GET request to open the raw JSON the backend returned.</p>
      </aside>
    </div>
  );
}

/* ------------------------------------------------------------------ Ctrl+K search */

function SearchPalette({ open, onClose }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const [active, setActive] = useState(0);
  const router = useRouter();
  const seq = useRef(0);
  useEffect(() => {
    if (!open) return undefined;
    const my = ++seq.current;
    const t = setTimeout(async () => {
      try {
        const r = await api(`/api/search?q=${encodeURIComponent(q)}`);
        if (my === seq.current) { setResults(r.results); setActive(0); }
      } catch { /* ignore */ }
    }, 150);
    return () => clearTimeout(t);
  }, [q, open]);
  if (!open) return null;
  const go = (r) => { onClose(); setQ(""); router.push(r.path); };
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 pt-24" data-modal-open="1" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="w-full max-w-xl overflow-hidden rounded-xl bg-white shadow-2xl">
        <input autoFocus className="w-full border-b border-slate-200 px-4 py-3 text-base outline-none" placeholder="Search orders, clients and pages…" value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setActive(Math.min(results.length - 1, active + 1)); }
            if (e.key === "ArrowUp") { e.preventDefault(); setActive(Math.max(0, active - 1)); }
            if (e.key === "Enter" && results[active]) go(results[active]);
            if (e.key === "Escape") onClose();
          }} />
        <ul className="max-h-80 overflow-y-auto">
          {results.map((r, i) => (
            <li key={`${r.path}${i}`}>
              <button onClick={() => go(r)} className={`flex w-full items-center gap-3 px-4 py-2 text-left text-sm ${i === active ? "bg-sky-50" : ""}`}>
                <span className="w-14 text-[10px] font-bold uppercase text-brand">{r.type}</span><span className="flex-1">{r.label}</span><span className="text-xs muted">{r.sub}</span>
              </button>
            </li>
          ))}
          {!results.length && <li className="px-4 py-3 text-sm muted">{q ? "No results." : "Type to search."}</li>}
        </ul>
        <div className="border-t border-slate-200 px-4 py-2 text-xs muted">↑ ↓ to move · Enter to open · Esc to close · Ctrl+K opens this anywhere</div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ the shell */

export default function AppShell({ children }) {
  const { user, ready, refresh } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [panel, setPanel] = useState(false);
  const [search, setSearch] = useState(false);
  const [userMenu, setUserMenu] = useState(false);
  const { summary, health, online, check } = useLiveStatus(user);

  // Sign-in and role check for this address.
  const allowed = user && allowedRoles(pathname).includes(user.role);
  useEffect(() => {
    if (!ready) return;
    if (!user) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    else if (!allowedRoles(pathname).includes(user.role)) router.replace(homeFor(user));
  }, [ready, user, pathname, router]);

  // Mark forms as "being edited" so live updates never overwrite what someone is typing.
  useEffect(() => {
    const onInput = (e) => { const f = e.target.closest && e.target.closest("form"); if (f) f.dataset.dirty = "1"; };
    const onKey = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setSearch(true); } };
    document.addEventListener("input", onInput);
    window.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("input", onInput); window.removeEventListener("keydown", onKey); };
  }, []);

  useEffect(() => { setMenuOpen(false); setUserMenu(false); }, [pathname]);

  const logout = async () => {
    await api("/api/logout", { method: "POST" }).catch(() => {});
    await refresh();
    toast.success("You have been signed out.");
    router.replace("/login");
  };

  if (!ready || !allowed) return <Loading />;

  const topRight = (dark) => (
    <div className="ml-auto flex items-center gap-2">
      <button onClick={() => setSearch(true)} className={`flex h-9 items-center gap-2 rounded-full border px-3 text-sm ${dark ? "border-white/25 text-white" : "border-mint-200 bg-white/80 text-slate-500"}`}>
        <Search size={16} /><span className="max-md:hidden">Search…</span><kbd className="max-md:hidden rounded bg-slate-100 px-1.5 text-[10px] text-slate-500">Ctrl K</kbd>
      </button>
      <LiveLight online={online} health={health} onClick={() => setPanel(true)} dark={dark} />
      <Bell_ summary={summary} onChange={() => check(false)} />
      <div className="relative">
        <button onClick={() => setUserMenu(!userMenu)} className={`flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm ${dark ? "text-white" : ""}`}>
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand font-bold text-white">{user.name.charAt(0).toUpperCase()}</span>
          <span className="max-lg:hidden">{user.name}</span>
        </button>
        {userMenu && (
          <div className="absolute right-0 z-40 mt-2 w-60 rounded-xl border border-slate-200 bg-white p-2 text-sm text-ink shadow-xl">
            <div className="px-2 py-1 text-xs muted">{user.email} · {ROLE_LABELS[user.role]}</div>
            <Link className="block rounded px-2 py-1.5 hover:bg-slate-50" href="/notifications">Notifications</Link>
            <Link className="flex items-center gap-2 rounded px-2 py-1.5 hover:bg-slate-50" href="/account/password"><KeyRound size={14} /> Change password</Link>
            <button className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-red-600 hover:bg-red-50" onClick={logout}><LogOut size={14} /> Sign out</button>
          </div>
        )}
      </div>
    </div>
  );

  const overlays = (
    <>
      <ApiPanel open={panel} onClose={() => setPanel(false)} health={health} online={online} />
      <SearchPalette open={search} onClose={() => setSearch(false)} />
    </>
  );

  const COMPANY = process.env.NEXT_PUBLIC_COMPANY_NAME || "IEPOMS";
  const isActive = (href) => pathname === href || (href !== "/dashboard" && href !== "/portal" && pathname.startsWith(`${href}/`));

  // Client portal: glass top bar, no sidebar.
  if (user.role === "client") {
    const links = [["/portal", "My orders"], ["/portal/orders/new", "+ New order"], ["/work", "Our work"]];
    return (
      <div className="min-h-screen">
        <header className="glass sticky top-0 z-30 !rounded-none !border-x-0 !border-t-0">
          <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-2.5">
            <Link href="/portal" className="flex items-center gap-2 font-bold"><BrandMark /><span className="max-sm:hidden">{COMPANY}</span></Link>
            <nav className="flex gap-1 text-sm">
              {links.map(([href, label]) => (
                <Link key={href} href={href} className={`rounded-full px-3 py-1.5 font-medium ${href === "/portal/orders/new" ? "max-sm:hidden" : ""} ${isActive(href) ? "bg-brand text-white shadow" : "hover:bg-mint-100"}`}>{label}</Link>
              ))}
            </nav>
            {topRight(false)}
          </div>
          <div className="laser-line opacity-70" />
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
        <footer className="py-5 text-center text-xs muted">All times in Bangladesh time{process.env.NEXT_PUBLIC_CONTACT_EMAIL && <> · Questions? <a className="link" href={`mailto:${process.env.NEXT_PUBLIC_CONTACT_EMAIL}`}>{process.env.NEXT_PUBLIC_CONTACT_EMAIL}</a></>}</footer>
        {overlays}
      </div>
    );
  }

  // Staff: glass sidebar + top bar (layout like GoCart's admin and seller panels).
  const nav = navFor(user.role);
  return (
    <div className="flex min-h-screen">
      <aside className={`glass fixed inset-y-0 left-0 z-40 flex w-64 flex-col !rounded-none !border-y-0 !border-l-0 transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${menuOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex items-center gap-2.5 px-4 py-4">
          <BrandMark /><span className="text-[13px] font-bold leading-tight">Image Editing Project &amp; Order Management System</span>
          <button className="ml-auto lg:hidden" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X size={18} /></button>
        </div>
        <div className="laser-line mx-4 mb-2 opacity-60" />
        <nav className="flex-1 overflow-y-auto px-3 pb-4">
          {nav.map((item, i) => item.section ? (
            <div key={i} className="px-3 pb-1 pt-4 text-[10px] font-bold uppercase tracking-wider text-slate-400">{item.section}</div>
          ) : (
            <Link key={item.href} href={item.href} className={`relative mb-0.5 flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${isActive(item.href) ? "bg-linear-to-r from-brand to-brand-dark text-white shadow-[0_6px_16px_-8px_rgba(15,185,141,.9)]" : "text-ink/75 hover:bg-white/80 hover:text-ink"}`}>
              <item.icon size={17} />{item.name}
            </Link>
          ))}
        </nav>
        {user.role === "admin" && <div className="p-3"><Link href="/orders/new" className="btn-primary w-full"><Plus size={16} /> New order</Link></div>}
        <div className="px-4 pb-4 text-xs text-slate-500">Signed in as {ROLE_LABELS[user.role]} · <Link className="link" href="/">Public site</Link></div>
      </aside>
      {menuOpen && <div className="fixed inset-0 z-30 bg-ink/30 backdrop-blur-sm lg:hidden" onClick={() => setMenuOpen(false)} />}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-white/70 bg-white/60 px-4 py-2.5 backdrop-blur-md">
          <button className="lg:hidden" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu /></button>
          {topRight(false)}
        </header>
        <main className="min-w-0 flex-1 p-4 md:p-6">{children}</main>
        <footer className="px-6 pb-4 text-xs muted">All times in Bangladesh time · Ctrl+K to search</footer>
      </div>
      {overlays}
    </div>
  );
}
