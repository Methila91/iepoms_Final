"use client";
// Admin: make a one-time "choose a new password" link for a person and send it to them.
// POST /api/users/{id}/reset-link → the link is shown once (only its hash is stored in the database).
import { useState } from "react";
import toast from "react-hot-toast";
import { Copy, Mail } from "lucide-react";
import { api } from "@/lib/client/api";
import { Modal } from "@/components/ui";

const COMPANY = process.env.NEXT_PUBLIC_COMPANY_NAME || "Image Expert India";

export function useResetLink() {
  const [link, setLink] = useState(null);
  const [busy, setBusy] = useState(false);
  const make = async (person) => {
    setBusy(true);
    try { setLink(await api(`/api/users/${person.id}/reset-link`, { method: "POST" })); } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(link.url); toast.success("Link copied."); } catch { toast.error("Copy did not work. Select the link and copy it."); }
  };
  const mailto = link ? `mailto:${link.email}?subject=${encodeURIComponent(`${COMPANY}: choose a new password`)}&body=${encodeURIComponent(`Hello ${link.name},\n\nUse this link to choose a new password (it works once, for ${link.minutes} minutes):\n${link.url}\n\nIf you did not ask for this, you can ignore this email.\n\n${COMPANY}`)}` : "";
  const modal = (
    <Modal title={link ? `Reset link for ${link.name}` : ""} open={!!link} onClose={() => setLink(null)}>
      {link && (
        <div>
          <p className="mb-3 text-sm">Send this link to <b>{link.email}</b>. It works once, for {link.minutes} minutes. It is shown only now; making a new link cancels this one.</p>
          <input className="input mb-4 font-mono text-xs" readOnly value={link.url} onFocus={(e) => e.target.select()} aria-label="Reset link" />
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className="btn-outline" onClick={copy}><Copy size={15} /> Copy link</button>
            <a className="btn-primary" href={mailto}><Mail size={15} /> Open in email</a>
          </div>
        </div>
      )}
    </Modal>
  );
  return { make, busy, modal };
}
