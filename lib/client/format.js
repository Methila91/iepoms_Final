// Formatting helpers for the screens. All dates arrive in UTC and are shown in Bangladesh time.
export const TZ = process.env.NEXT_PUBLIC_TIMEZONE || "Asia/Dhaka";

export const STATUS_LABELS = {
  new: "New", assigned: "Assigned", in_progress: "In Progress", in_qc: "In QC",
  revision_required: "Revision Required", approved: "Approved", delivered: "Delivered", cancelled: "Cancelled",
};

export const ROLE_LABELS = { admin: "Admin / Manager", editor: "Editor", qc: "QC", client: "Client" };

/** Accepts ISO strings ("…Z") and MySQL-style UTC text ("2026-12-08 10:00:00", as in the demo data). */
export function toDate(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  const s = String(value);
  const d = new Date(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(s) ? `${s.replace(" ", "T")}Z` : s);
  return Number.isNaN(d.getTime()) ? null : d;
}

function parts(value) {
  const d = toDate(value);
  if (!d) return null;
  const p = {};
  new Intl.DateTimeFormat("en-GB", { timeZone: TZ, year: "numeric", month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: true })
    .formatToParts(d).forEach((x) => { p[x.type] = x.value; });
  const n = {};
  new Intl.DateTimeFormat("en-GB", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .formatToParts(d).forEach((x) => { n[x.type] = x.value; });
  return { ...p, dayPeriod: (p.dayPeriod || "").toUpperCase(), Y: n.year, M: n.month, D: n.day, H: n.hour, m: n.minute };
}

/** "08 Dec 2026, 02:15 PM" */
export const dt = (v) => { const p = parts(v); return p ? `${p.day} ${p.month} ${p.year}, ${p.hour}:${p.minute} ${p.dayPeriod}` : "—"; };
/** "08 Dec, 02:15 PM" */
export const dtShort = (v) => { const p = parts(v); return p ? `${p.day} ${p.month}, ${p.hour}:${p.minute} ${p.dayPeriod}` : "—"; };
/** "08 Dec 2026" */
export const dateOnly = (v) => { const p = parts(v); return p ? `${p.day} ${p.month} ${p.year}` : "—"; };
/** Value for <input type="datetime-local"> in Bangladesh time. */
export const dtInput = (v) => { const p = parts(v); return p ? `${p.Y}-${p.M}-${p.D}T${p.H}:${p.m}` : ""; };
/** "YYYY-MM-DD" of a date in Bangladesh time. */
export const ymd = (v) => { const p = parts(v); return p ? `${p.Y}-${p.M}-${p.D}` : ""; };

export function relTime(value) {
  const d = toDate(value);
  if (!d) return "";
  const diff = (d.getTime() - Date.now()) / 1000;
  const abs = Math.abs(diff);
  if (abs < 60) return "just now";
  let text;
  if (abs < 3600) text = `${Math.max(1, Math.round(abs / 60))} min`;
  else if (abs < 172800) text = `${Math.round(abs / 360) / 10} h`;
  else text = `${Math.round(abs / 86400)} days`;
  return diff >= 0 ? `in ${text}` : `${text} ago`;
}

export const money = (n) => `$${Number(n || 0).toFixed(2)}`;
export const num = (n) => Number(n || 0).toLocaleString("en-US");
