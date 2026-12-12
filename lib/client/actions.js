// Readable text for audit-log entries (order timeline and Audit Log page).
const ACTIONS = {
  "order.created": "Order created",
  "order.updated": "Order edited",
  "order.assign": "Editor assigned",
  "order.reassigned": "Reassigned",
  "order.start": "Work started",
  "order.submit": "Submitted to QC",
  "order.approve": "Approved by QC",
  "order.reject": "Revision requested by QC",
  "order.resume": "Rework started",
  "order.deliver": "Delivered",
  "order.client_revision": "Client requested a revision",
  "order.cancel": "Cancelled",
  "order.confirm": "Client order confirmed",
  "order.price_changed": "Prices changed",
  "review.created": "Client review",
  "review.updated": "Client review changed",
  "review.published": "Review shown on website",
  "review.hidden": "Review hidden from website",
  "order.deleted": "Order removed",
  "order.decline": "Client order declined",
  "signup.approved": "Sign-up approved",
  "signup.declined": "Sign-up declined",
  "portfolio.created": "Portfolio picture added",
  "portfolio.updated": "Portfolio picture edited",
  "portfolio.deleted": "Portfolio picture removed",
  "site.updated": "Website content changed",
  "order.due_overridden": "Due time changed",
  "file.added": "File link added",
  "file.removed": "File link removed",
  "client.created": "Client added",
  "client.updated": "Client edited",
  "client.registered": "Client signed up",
  "client.activated": "Client activated",
  "client.deactivated": "Client deactivated",
  "client.deleted": "Client removed",
  "order.price_proposed": "Higher price proposed to client",
  "order.price_accepted": "New price accepted",
  "order.price_declined": "Client declined new price",
  "order.price_withdrawn": "Price proposal withdrawn",
  "password.reset_requested": "Asked for a password reset",
  "password.reset_link_created": "Password reset link made",
  "password.reset": "Password reset with link",
  "client_login.created": "Portal login created",
  "client_login.password_reset": "Portal password reset",
  "service.created": "Service added",
  "service.updated": "Service edited",
  "service.picture_changed": "Service picture changed",
  "user.created": "User created",
  "user.updated": "User edited",
  "user.activated": "User activated",
  "user.deactivated": "User deactivated",
  "service.activated": "Service activated",
  "service.deactivated": "Service deactivated",
  "client_login.activated": "Portal login activated",
  "client_login.deactivated": "Portal login deactivated",
  "user.password_changed": "Password changed",
};

export const actionLabel = (a) => ACTIONS[a] || a;

/** Short readable summary of an entry's details object. */
export function detailText(d) {
  if (!d || typeof d !== "object") return "";
  const parts = [];
  if (d.reason) parts.push(`Reason: ${d.reason}`);
  if (d.rating) parts.push(`${"★".repeat(d.rating)}${"☆".repeat(5 - d.rating)}`);
  if (Array.isArray(d.changes)) parts.push(d.changes.map((c) => `${c.service}: ${c.from} → ${c.to}`).join(", ") + (d.total_after !== undefined ? ` (total ${d.total_before} → ${d.total_after})` : ""));
  if (d.order_code && d.title) parts.push(`${d.order_code} – ${d.title}${d.client ? ` (${d.client})` : ""}`);
  if (d.comments) parts.push(`Comments: ${d.comments}`);
  if (d.editor) parts.push(`Editor: ${d.editor}`);
  if (d.to_editor) parts.push(`${d.from_editor ? `From ${d.from_editor} ` : ""}to ${d.to_editor}`);
  if (d.reference) parts.push(`Reference: ${d.reference}`);
  if (d.name) parts.push(String(d.name));
  if (d.round) parts.push(`Round ${d.round}`);
  if (!parts.length) {
    const keys = Object.keys(d).slice(0, 4);
    keys.forEach((k) => parts.push(`${k.replace(/_/g, " ")}: ${typeof d[k] === "object" ? JSON.stringify(d[k]) : d[k]}`));
  }
  return parts.join(" · ");
}
