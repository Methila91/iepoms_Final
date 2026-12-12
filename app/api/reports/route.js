// GET /api/reports?from=YYYY-MM-DD&to=YYYY-MM-DD (Admin). Default: the last 30 days.
import { route, ADMIN } from "@/lib/api";
import { dayRange } from "@/lib/validate";
import { periodReport } from "@/lib/reports";

const ymd = (d) => new Date(d.getTime() + 6 * 3600000).toISOString().slice(0, 10);

export const GET = route(async ({ query }) => {
  let from = /^\d{4}-\d{2}-\d{2}$/.test(query.from || "") ? query.from : ymd(new Date(Date.now() - 29 * 86400000));
  let to = /^\d{4}-\d{2}-\d{2}$/.test(query.to || "") ? query.to : ymd(new Date());
  if (from > to) [from, to] = [to, from];
  const [start, end] = dayRange(from, to);
  return { from, to, ...(await periodReport(start, end)) };
}, { access: ADMIN });
