"use client";
// Wraps every page: pop-up messages (react-hot-toast) and the signed-in user (session).
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { Toaster } from "react-hot-toast";
import { api } from "@/lib/client/api";

const SessionContext = createContext({ user: null, unread: 0, ready: false, refresh: async () => {} });

export function useSession() {
  return useContext(SessionContext);
}

export default function Providers({ children }) {
  const [state, setState] = useState({ user: null, unread: 0, ready: false });

  const refresh = useCallback(async () => {
    try {
      const s = await api("/api/session");
      setState({ user: s.user, unread: s.unread, ready: true });
      return s.user;
    } catch {
      setState((old) => ({ ...old, ready: true }));
      return null;
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return (
    <SessionContext.Provider value={{ ...state, refresh, setUser: (user) => setState((s) => ({ ...s, user })) }}>
      {/* Pop-up messages bottom-right, white cards like the company website's pop-up */}
      <Toaster position="bottom-right" toastOptions={{ duration: 5000, style: { borderRadius: "14px", background: "rgba(255,255,255,.92)", backdropFilter: "blur(10px)", boxShadow: "0 10px 30px -10px rgba(15,90,70,.45), 0 0 0 1px rgba(166,244,217,.9)", borderLeft: "4px solid #0fb98d" } }} />
      {children}
    </SessionContext.Provider>
  );
}
