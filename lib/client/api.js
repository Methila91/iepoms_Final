"use client";
// How the FRONTEND talks to the BACKEND.
// Every screen calls api("/api/...") here; the answer is the "data" part of the JSON.
// - Requests that change data carry "X-Requested-With: iepoms" (the backend refuses them otherwise).
// - Errors become ApiError {status, message, fields}.
// - Every request is logged for the "API activity" panel, and the connection state is tracked.

export class ApiError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields || {};
  }
}

export const activity = []; // newest first
let online = null;

function emit(name, detail) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(name, { detail }));
}

export function isOnline() {
  return online;
}

function setOnline(value) {
  if (online !== value) {
    online = value;
    emit("api:connection", { online: value });
  }
}

/**
 * api(path, {method, body, background, raw})
 * background: automatic check (live updates) — not counted as user activity by the backend.
 * raw: return the response text instead of the data (used to compare answers).
 */
export async function api(path, opts = {}) {
  const method = opts.method || "GET";
  const headers = { Accept: "application/json" };
  const isForm = typeof FormData !== "undefined" && opts.body instanceof FormData; // file upload
  if (method !== "GET") {
    if (!isForm) headers["Content-Type"] = "application/json"; // the browser sets the multipart boundary itself
    headers["X-Requested-With"] = "iepoms";
  }
  if (opts.background) headers["X-IEPOMS-Background"] = "1";
  const started = performance.now();
  let res;
  try {
    res = await fetch(path, { method, headers, body: method === "GET" || method === "DELETE" ? undefined : isForm ? opts.body : JSON.stringify(opts.body || {}), cache: "no-store", credentials: "same-origin" });
  } catch {
    activity.unshift({ at: new Date(), method, path, status: 0, ms: Math.round(performance.now() - started), auto: !!opts.background });
    activity.length = Math.min(activity.length, 60);
    emit("api:activity");
    setOnline(false);
    throw new ApiError(0, "Cannot reach the server. Is it still running (npm run dev) and is MySQL started?");
  }
  const text = await res.text();
  activity.unshift({ at: new Date(), method, path, status: res.status, ms: Math.round(performance.now() - started), auto: !!opts.background });
  activity.length = Math.min(activity.length, 60);
  emit("api:activity");
  setOnline(true);
  let payload = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = null;
  }
  if (!res.ok) {
    const err = (payload && payload.error) || {};
    throw new ApiError(res.status, err.message || `Unexpected error (${res.status}).`, err.fields);
  }
  if (opts.raw) return text;
  return payload ? payload.data : null;
}

/** Build "/api/x?a=1&b=2", leaving out empty values. */
export function withQuery(path, params) {
  const q = new URLSearchParams();
  Object.entries(params || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") q.set(k, v);
  });
  const s = q.toString();
  return s ? `${path}?${s}` : path;
}
