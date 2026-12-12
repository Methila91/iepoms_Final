// The one wrapper every API route uses (backend entrance).
//
//   export const GET = route(async ({ user, params, query, body }) => { ...; return data; }, { access: ["admin"] });
//
// It does, in order:
//  1. CSRF check: requests that change data must carry the header "X-Requested-With: iepoms"
//     (other websites cannot add this header; together with the SameSite cookie this blocks CSRF).
//  2. Who is signed in (session cookie) and whether they may call this route:
//     access "guest" = anyone, "auth" = signed in, or a list of roles.
//  3. Reads the JSON body and the query string.
//  4. Runs the handler and answers {"data": ...}; errors become {"error": {status, message, fields}}.
import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { HttpError, ValidationError } from "@/lib/errors";

export const STAFF = ["admin", "editor", "qc"];
export const ADMIN = ["admin"];
export const CLIENT = ["client"];

/** Return created(data) from a handler to answer with HTTP 201. */
export function created(data) {
  return { __status: 201, data };
}

function errorResponse(status, message, fields) {
  return NextResponse.json({ error: { status, message, ...(fields ? { fields } : {}) } }, { status, headers: { "Cache-Control": "no-store" } });
}

/** JSON cannot hold BigInt or Prisma Decimal directly; convert them to plain numbers. */
function toJson(value) {
  return JSON.parse(JSON.stringify(value, (k, v) => {
    if (typeof v === "bigint") return Number(v);
    if (v && typeof v === "object" && v.constructor && v.constructor.name === "Decimal") return Number(v);
    return v;
  }));
}

export function clientIp(req) {
  const fwd = req.headers.get("x-forwarded-for");
  return (fwd ? fwd.split(",")[0] : req.headers.get("x-real-ip") || "127.0.0.1").trim().slice(0, 45);
}

export function route(handler, { access = "auth" } = {}) {
  return async (req, ctx) => {
    try {
      const method = req.method.toUpperCase();
      if (method !== "GET" && req.headers.get("x-requested-with") !== "iepoms") {
        throw new HttpError(419, "Security check failed. Please reload the page and try again.");
      }
      const background = req.headers.get("x-iepoms-background") === "1";
      const found = await currentUser({ background });
      const user = found && !found.expired ? found : null;

      if (access !== "guest") {
        if (!user) {
          throw new HttpError(401, found && found.expired ? "Your session expired after inactivity. Please sign in again." : "Please sign in.");
        }
        if (Array.isArray(access) && !access.includes(user.role)) {
          throw new HttpError(403, "You do not have permission to do this.");
        }
      }

      let body = {};
      let form = null; // multipart/form-data = photo upload
      if (method === "POST" && (req.headers.get("content-type") || "").startsWith("multipart/form-data")) {
        try {
          form = await req.formData();
        } catch {
          throw new HttpError(400, "The upload could not be read. Please try again.");
        }
      } else if (method !== "GET" && method !== "DELETE") {
        const text = await req.text();
        if (text) {
          try {
            body = JSON.parse(text);
          } catch {
            throw new HttpError(400, "The request body is not valid JSON.");
          }
          if (!body || typeof body !== "object" || Array.isArray(body)) throw new HttpError(400, "The request body must be a JSON object.");
        }
      }
      const query = Object.fromEntries(new URL(req.url).searchParams.entries());
      const params = ctx && ctx.params ? await ctx.params : {};

      const result = await handler({ req, user, params, body, form, query, ip: clientIp(req) });
      if (result instanceof Response) return result;
      const status = result && result.__status ? result.__status : 200;
      const data = result && result.__status ? result.data : result;
      return NextResponse.json({ data: toJson(data === undefined ? null : data) }, { status, headers: { "Cache-Control": "no-store" } });
    } catch (error) {
      if (error instanceof ValidationError) return errorResponse(422, error.message, error.fields);
      if (error instanceof HttpError) return errorResponse(error.status, error.message);
      // Prisma: a unique value already exists (e.g. email)
      if (error && error.code === "P2002") return errorResponse(409, "This value is already in use.");
      // Prisma: a table or column is missing → the database upgrade has not been run yet.
      if (error && (error.code === "P2021" || error.code === "P2022")) {
        console.error("Database structure is out of date:", error.message);
        return errorResponse(500, "The database needs an upgrade: stop the site and run  npm run db:upgrade  once.");
      }
      console.error("API error:", error);
      return errorResponse(500, "Something went wrong on the server. The details are in the terminal where npm run dev is running.");
    }
  };
}

/** Parse a route id ("12") into a number, or answer 404. */
export function idParam(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(404, "Not found.");
  return n;
}
