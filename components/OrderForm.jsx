"use client";
// New / edit order form (Admin). Saves with POST /api/orders or PUT /api/orders/{id}.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { api } from "@/lib/client/api";
import { useApi, useSubmit } from "@/lib/client/hooks";
import { dtInput } from "@/lib/client/format";
import { Field, Loading, ErrorBox, Options } from "@/components/ui";
import ItemsEditor, { emptyLine } from "@/components/ItemsEditor";

const PRIORITIES = [{ value: "low", label: "Low" }, { value: "normal", label: "Normal" }, { value: "high", label: "High" }, { value: "urgent", label: "Urgent" }];
const FORMATS = ["JPG", "PNG", "PSD", "TIFF"];

export default function OrderForm({ orderId }) {
  const router = useRouter();
  const { data: lists, error: listError } = useApi("/api/orders/form-data", { live: false });
  const { data: existing, error: loadError } = useApi(orderId ? `/api/orders/${orderId}` : null, { live: false });
  const [f, setF] = useState({ clientId: "", title: "", instructions: "", priority: "normal", returnFormat: "JPG", receivedAt: "" });
  const [items, setItems] = useState([emptyLine()]);
  const [loaded, setLoaded] = useState(!orderId);
  const [priceReason, setPriceReason] = useState(""); // shown to the client if the edit changes the total
  const { submit, errors, busy } = useSubmit();

  useEffect(() => {
    if (!existing || loaded) return;
    const o = existing.order;
    if (o.status !== "new") { toast.error("Only orders with status New can be edited."); router.replace(`/orders/${o.id}`); return; }
    setF({ clientId: String(o.client.id), title: o.title, instructions: o.instructions || "", priority: o.priority, returnFormat: o.returnFormat, receivedAt: dtInput(o.receivedAt) });
    setItems(existing.items.map((i) => ({ serviceId: String(i.serviceId), quantity: String(i.quantity), instructions: i.instructions || "" })));
    setLoaded(true);
  }, [existing, loaded, router]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const onSubmit = submit(async () => {
    const body = { ...f, items, priceReason };
    const r = orderId ? await api(`/api/orders/${orderId}`, { method: "PUT", body }) : await api("/api/orders", { method: "POST", body });
    if (r.priceMode === "pending") toast(r.message, { icon: "⏳", duration: 9000 }); else toast.success(r.message);
    router.push(`/orders/${r.id}`);
  });

  if (listError || loadError) return <ErrorBox error={listError || loadError} />;
  if (!lists || !loaded) return <Loading />;
  // While editing, keep the order's current client in the list even if it has been deactivated.
  const clients = lists.allClients.filter((c) => c.isActive || String(c.id) === f.clientId);

  return (
    <form onSubmit={onSubmit} noValidate>
      <div className="card mb-5 grid gap-4 p-5 md:grid-cols-2">
        <Field label="Client *" name="clientId" errors={errors}>
          <select id="clientId" className="input" value={f.clientId} onChange={set("clientId")}>
            <option value="">Choose a client…</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name}{c.country ? ` (${c.country})` : ""}</option>)}
          </select>
        </Field>
        <Field label="Order title *" name="title" errors={errors}><input id="title" className="input" maxLength={150} value={f.title} onChange={set("title")} /></Field>
        <Field label="Priority *" name="priority" errors={errors}><select id="priority" className="input" value={f.priority} onChange={set("priority")}><Options list={PRIORITIES} /></select></Field>
        <Field label="Return format *" name="returnFormat" errors={errors}><select id="returnFormat" className="input" value={f.returnFormat} onChange={set("returnFormat")}><Options list={FORMATS} /></select></Field>
        <Field label="Received time (Bangladesh time)" name="receivedAt" errors={errors} help="Leave empty for now. The due time is counted from this.">
          <input id="receivedAt" type="datetime-local" className="input" value={f.receivedAt} onChange={set("receivedAt")} />
        </Field>
        <Field label="Instructions" name="instructions" errors={errors} className="md:col-span-2"><textarea id="instructions" rows={4} className="input" maxLength={5000} value={f.instructions} onChange={set("instructions")} /></Field>
      </div>
      <div className="card mb-5">
        <div className="card-head">Services</div>
        <div className="p-4"><ItemsEditor items={items} setItems={setItems} services={lists.services} maxItems={lists.limits.maxItems} maxQuantity={lists.limits.maxQuantity} error={errors.items && errors.items[0]} /></div>
      </div>
      {orderId && existing && existing.order.confirmation === "confirmed" && (
        <div className="card mb-5 p-5">
          <p className="mb-3 text-sm muted">This order is confirmed, so its price is agreed with the client. Services already on the order keep their agreed price per image. If your changes make the total <b>lower</b>, it is saved and the client is notified. If the total gets <b>higher</b>, the client must accept it first; until then the old services and price stay.</p>
          <Field label="Reason for the client (needed if the total changes)" name="priceReason" errors={errors}><input id="priceReason" className="input" maxLength={500} placeholder="e.g. 20 more images added, as you asked by email" value={priceReason} onChange={(e) => setPriceReason(e.target.value)} /></Field>
        </div>
      )}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-outline" onClick={() => router.back()}>Cancel</button>
        <button className="btn-primary" disabled={busy}>{busy ? "Saving…" : orderId ? "Save changes" : "Create order"}</button>
      </div>
    </form>
  );
}
