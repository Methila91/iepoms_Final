"use client";
// Services and prices (Admin) — GET/POST /api/services, PUT /api/services/{id}, POST …/toggle,
// POST/DELETE /api/services/{id}/picture (the picture on the home page card).
// A new price applies to new orders only; old orders keep the price saved on their lines.
import { useState } from "react";
import toast from "react-hot-toast";
import { Plus } from "lucide-react";
import { api } from "@/lib/client/api";
import { useApi, useSubmit } from "@/lib/client/hooks";
import { money } from "@/lib/client/format";
import { PageHeader, Loading, ErrorBox, Empty, ActiveBadge, Modal, Field } from "@/components/ui";
import { ServicePicture } from "@/components/ServicePicture";
import { UploadZone } from "@/components/Uploader";

const EMPTY = { name: "", category: "", description: "", unitPrice: "", turnaroundHours: "24" };

export default function ServicesPage() {
  const { data, error, loading, reload } = useApi("/api/services");
  const [editing, setEditing] = useState(null); // null | "new" | service
  const [f, setF] = useState(EMPTY);
  const { submit, errors, busy, setErrors } = useSubmit();

  const open = (s) => {
    setErrors({});
    setF(s === "new" ? EMPTY : { name: s.name, category: s.category, description: s.description || "", unitPrice: String(s.unitPrice), turnaroundHours: String(s.turnaroundHours) });
    setEditing(s);
  };
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const onSubmit = submit(async () => {
    const r = editing === "new" ? await api("/api/services", { method: "POST", body: f }) : await api(`/api/services/${editing.id}`, { method: "PUT", body: f });
    toast.success(r.message);
    setEditing(null);
    reload();
  });
  const toggle = async (s) => {
    try { const r = await api(`/api/services/${s.id}/toggle`, { method: "POST" }); toast.success(r.message); reload(); } catch (e) { toast.error(e.message); }
  };
  const categories = data ? [...new Set(data.map((s) => s.category))] : [];
  // Picture of a service card on the home page.
  const [pic, setPic] = useState(null); // service whose picture dialog is open
  const [picUrl, setPicUrl] = useState("");
  const { submit: submitPic, errors: picErrors, busy: picBusy } = useSubmit();
  const afterPicture = async (r) => { toast.success(r.message); setPic(null); setPicUrl(""); reload(); };
  const savePicUrl = submitPic(async () => afterPicture(await api(`/api/services/${pic.id}/picture`, { method: "POST", body: { url: picUrl } })));
  const resetPic = async () => { try { await afterPicture(await api(`/api/services/${pic.id}/picture`, { method: "DELETE" })); } catch (e) { toast.error(e.message); } };
  // Quick price change right in the table.
  const [prices, setPrices] = useState({});
  const savePrice = async (s) => {
    const value = prices[s.id];
    try {
      await api(`/api/services/${s.id}`, { method: "PUT", body: { name: s.name, category: s.category, description: s.description || "", unitPrice: value, turnaroundHours: String(s.turnaroundHours) } });
      toast.success(`${s.name}: price is now $${Number(value).toFixed(2)} per image.`);
      setPrices((p) => { const n = { ...p }; delete n[s.id]; return n; });
      reload();
    } catch (e) { toast.error(e.message); }
  };

  return (
    <>
      <PageHeader title="Services and prices" sub="Change a price in the table and click Save. New prices apply to new orders and show on the home page; an existing order keeps its price (use Change prices on the order)."><button className="btn-primary" onClick={() => open("new")}><Plus size={16} /> Add service</button></PageHeader>
      {loading && !data && <Loading />}
      {error && <ErrorBox error={error} />}
      {data && (
        <div className="card overflow-x-auto">
          {!data.length ? <Empty>No services yet.</Empty> : (
            <table className="table">
              <thead><tr><th className="w-24">Picture</th><th>Service</th><th>Category</th><th>Price</th><th>Turnaround</th><th>Used in</th><th>Status</th><th></th></tr></thead>
              <tbody>{data.map((s) => (
                <tr key={s.id}>
                  <td><button type="button" className="block w-20 overflow-hidden rounded-lg border border-mint-200" title="Change the picture" onClick={() => { setPicUrl(""); setPic(s); }}><ServicePicture src={s.picture} name={s.name} category={s.category} className="aspect-[4/3]" /></button></td>
                  <td><b>{s.name}</b>{s.description && <div className="text-xs muted">{s.description}</div>}</td>
                  <td>{s.category}</td>
                  <td>
                    <form className="flex items-center gap-1.5" onSubmit={(e) => { e.preventDefault(); e.currentTarget.dataset.dirty = ""; savePrice(s); }}>
                      <span className="muted">$</span>
                      <input type="number" min="0" step="0.01" className="input !w-24 !py-1" aria-label={`Price of ${s.name}`} value={prices[s.id] ?? s.unitPrice.toFixed(2)} onChange={(e) => setPrices({ ...prices, [s.id]: e.target.value })} />
                      {prices[s.id] !== undefined && Number(prices[s.id]) !== s.unitPrice && <button className="btn-primary !px-2.5 !py-1 text-xs">Save</button>}
                    </form>
                  </td><td>{s.turnaroundHours} h</td><td>{s.usageCount} line(s)</td><td><ActiveBadge active={s.isActive} /></td>
                  <td className="whitespace-nowrap text-right"><button className="btn-outline !py-1 mr-2" onClick={() => { setPicUrl(""); setPic(s); }}>Picture</button><button className="btn-outline !py-1 mr-2" onClick={() => open(s)}>Edit</button><button className="btn-outline !py-1" onClick={() => toggle(s)}>{s.isActive ? "Deactivate" : "Activate"}</button></td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </div>
      )}
      <Modal title={editing === "new" ? "Add service" : "Edit service"} open={!!editing} onClose={() => setEditing(null)}>
        <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2" noValidate>
          <Field label="Name *" name="name" errors={errors} className="sm:col-span-2"><input id="name" className="input" value={f.name} onChange={set("name")} /></Field>
          <Field label="Category *" name="category" errors={errors}><input id="category" className="input" list="cats" value={f.category} onChange={set("category")} /><datalist id="cats">{categories.map((c) => <option key={c} value={c} />)}</datalist></Field>
          <Field label="Price per image (USD) *" name="unitPrice" errors={errors}><input id="unitPrice" type="number" min="0" step="0.01" className="input" value={f.unitPrice} onChange={set("unitPrice")} /></Field>
          <Field label="Turnaround (hours) *" name="turnaroundHours" errors={errors}><input id="turnaroundHours" type="number" min="1" max="720" className="input" value={f.turnaroundHours} onChange={set("turnaroundHours")} /></Field>
          <Field label="Description" name="description" errors={errors} className="sm:col-span-2"><textarea id="description" rows={3} className="input" value={f.description} onChange={set("description")} /></Field>
          <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" className="btn-outline" onClick={() => setEditing(null)}>Cancel</button><button className="btn-primary" disabled={busy}>{busy ? "Saving…" : "Save"}</button></div>
        </form>
      </Modal>
      <Modal title={pic ? `Picture · ${pic.name}` : ""} open={!!pic} onClose={() => setPic(null)}>
        {pic && (
          <div>
            <div className="mb-3 overflow-hidden rounded-xl border border-mint-200"><ServicePicture src={pic.picture} name={pic.name} category={pic.category} /></div>
            <p className="mb-3 text-xs muted">{pic.pictureSource === "custom" ? "Your own picture." : pic.pictureSource === "default" ? "Default picture from the company website (lib/siteContent.js)." : "No picture yet: the home page shows an icon."} It is shown on the home page service card.</p>
            <UploadZone endpoint={`/api/services/${pic.id}/picture`} multiple={false} small label="Upload a picture from this computer (JPG, PNG, WEBP)" onDone={() => { setPic(null); reload(); }} />
            <form onSubmit={savePicUrl} className="mt-4 flex items-start gap-2" noValidate>
              <Field label="…or paste a picture link" name="url" errors={picErrors} className="flex-1"><input id="url" className="input" placeholder="https://… or /images/name.jpg" value={picUrl} onChange={(e) => setPicUrl(e.target.value)} /></Field>
              <button className="btn-primary mt-6" disabled={picBusy || !picUrl.trim()}>Use link</button>
            </form>
            {pic.pictureSource === "custom" && <div className="mt-4 text-right"><button type="button" className="btn-outline" onClick={resetPic}>Use the default picture again</button></div>}
          </div>
        )}
      </Modal>
    </>
  );
}
