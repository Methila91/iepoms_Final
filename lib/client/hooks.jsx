"use client";
// useApi: load data from the backend and keep it LIVE.
// Every few seconds the same request is sent again (marked as a background check). If the backend's
// answer changed — another user saved something, or someone edited the database directly — the screen
// updates and a pop-up says so. If the user is typing in a form or has a dialog open, a pop-up offers
// "Refresh now" instead, so nothing typed is lost.
import { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { api, ApiError } from "@/lib/client/api";

export const LIVE_SECONDS = 5;

/** True while the user is busy: typing in a changed form, a dialog open, or dragging a card. */
export function userIsBusy() {
  if (typeof document === "undefined") return false;
  return !!(document.querySelector('form[data-dirty="1"]') || document.querySelector("[data-modal-open]") || document.querySelector("[data-dragging]"));
}

export function useApi(path, { live = true } = {}) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const lastText = useRef(null);
  const pathRef = useRef(path);
  pathRef.current = path;

  const load = useCallback(async () => {
    if (!path) return;
    setLoading(true);
    try {
      const text = await api(path, { raw: true });
      lastText.current = text;
      setData(JSON.parse(text).data);
      setError(null);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, [path]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!live || !path) return undefined;
    const timer = setInterval(async () => {
      if (document.hidden || lastText.current === null) return;
      try {
        const text = await api(path, { background: true, raw: true });
        if (pathRef.current !== path || text === lastText.current) return;
        if (userIsBusy()) {
          toast((t) => (
            <span className="flex items-center gap-3">
              Someone changed data on this screen.
              <button className="btn-primary !py-1" onClick={() => { toast.dismiss(t.id); lastText.current = text; setData(JSON.parse(text).data); }}>Refresh now</button>
            </span>
          ), { id: "refresh-offer", duration: 15000 });
          return;
        }
        lastText.current = text;
        setData(JSON.parse(text).data);
        toast("This screen was updated with the latest data from the server.", { id: "live-update", icon: "🔄" });
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`;
      }
    }, LIVE_SECONDS * 1000);
    return () => clearInterval(timer);
  }, [live, path]);

  return { data, error, loading, reload: load, setData };
}

/**
 * Form submit helper: calls fn(), shows backend field errors under the inputs, blocks double clicks.
 *   const { submit, errors, busy } = useSubmit();
 *   <form onSubmit={submit(async () => { await api(...); })}>
 */
export function useSubmit() {
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const submit = (fn) => async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (busy) return;
    const form = e && e.currentTarget;
    setBusy(true);
    setErrors({});
    try {
      await fn();
      if (form && form.dataset) form.dataset.dirty = "";
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fields || {}).length) {
        setErrors(err.fields);
        toast.error(err.message);
      } else {
        toast.error(err.message || "Something went wrong.");
        if (err instanceof ApiError && err.status === 401) window.location.href = "/login";
      }
    } finally {
      setBusy(false);
    }
  };
  return { submit, errors, busy, setErrors };
}
