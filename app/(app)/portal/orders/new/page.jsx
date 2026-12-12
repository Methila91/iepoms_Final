"use client";
// Client places an order — POST /api/portal/orders {title, instructions, returnFormat, items[], files[]}
import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Plus, ImagePlus, X } from "lucide-react";
import { api } from "@/lib/client/api";
import { uploadFiles } from "@/components/Uploader";
import { useApi, useSubmit } from "@/lib/client/hooks";
import { PageHeader, Loading, ErrorBox, Field, Options } from "@/components/ui";
import ItemsEditor, { emptyLine } from "@/components/ItemsEditor";

const emptyLink = () => ({ url: "", originalName: "", fileFormat: "JPG" });

export default function PortalNewOrderPage() {
  const router = useRouter();
  const { data, error } = useApi("/api/portal/form-data", { live: false });
  const [f, setF] = useState({ title: "", instructions: "", returnFormat: "JPG" });
  const [items, setItems] = useState([emptyLine()]);
  const [files, setFiles] = useState([emptyLink()]);
  const [photos, setPhotos] = useState([]); // picture files chosen on this computer (uploaded after the order is created)
  const { submit, errors, busy } = useSubmit();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const setFile = (i, k, v) => setFiles(files.map((x, n) => (n === i ? { ...x, [k]: v } : x)));

  const onSubmit = submit(async () => {
    // Empty link rows are ignored by the backend; with photos chosen, no link is needed.
    const r = await api("/api/portal/orders", { method: "POST", body: { ...f, items, files, photoCount: photos.length } });
    toast.success(r.message);
    if (photos.length) {
      try {
        for (let i = 0; i < photos.length; i += 10) {
          const u = await uploadFiles(`/api/portal/orders/${r.id}/upload`, photos.slice(i, i + 10));
          toast.success(u.message);
        }
      } catch (e) {
        toast.error(`The order was created, but photos could not all be uploaded: ${e.message} You can add them on the order page.`);
      }
    }
    router.push(`/portal/orders/${r.id}`);
  });

  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;
  const fileError = Object.keys(errors).find((k) => k.startsWith("files"));
  return (
    <>
      <PageHeader title="New order" sub="After you send it, we check the order and confirm the price and the expected delivery time." />
      <form onSubmit={onSubmit} noValidate>
        <div className="card mb-5 grid gap-4 p-5 md:grid-cols-2">
          <Field label="Order name *" name="title" errors={errors} help="For example: Spring catalogue – 120 product photos"><input id="title" className="input" maxLength={150} value={f.title} onChange={set("title")} /></Field>
          <Field label="Return format *" name="returnFormat" errors={errors}><select id="returnFormat" className="input" value={f.returnFormat} onChange={set("returnFormat")}><Options list={["JPG", "PNG", "PSD", "TIFF"]} /></select></Field>
          <Field label="Instructions" name="instructions" errors={errors} className="md:col-span-2"><textarea id="instructions" rows={4} className="input" maxLength={5000} value={f.instructions} onChange={set("instructions")} placeholder="Background colour, size, margins, shadows…" /></Field>
        </div>
        <div className="card mb-5"><div className="card-head">Services</div><div className="p-4"><ItemsEditor items={items} setItems={setItems} services={data.services} maxItems={data.limits.maxItems} maxQuantity={data.limits.maxQuantity} error={errors.items && errors.items[0]} /></div></div>
        <div className="card mb-5">
          <div className="card-head">Upload photos <span className="text-xs font-normal muted">JPG, PNG, WEBP or GIF · or share links below</span></div>
          <div className="p-4">
            <label className="flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-2 border-dashed border-mint-200 bg-white/60 p-5 text-center hover:border-brand">
              <ImagePlus className="text-brand" />
              <span className="text-sm font-semibold">Choose photos from your computer</span>
              <input type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={(e) => { setPhotos([...photos, ...Array.from(e.target.files)].slice(0, 60)); e.target.value = ""; }} />
            </label>
            {photos.length > 0 && (
              <ul className="mt-3 grid gap-1 text-sm sm:grid-cols-2">
                {photos.map((p, i) => (
                  <li key={i} className="flex items-center justify-between rounded-lg bg-mint-100/60 px-3 py-1.5"><span className="truncate">{p.name}</span><button type="button" onClick={() => setPhotos(photos.filter((_, n) => n !== i))} aria-label={`Remove ${p.name}`}><X size={14} /></button></li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-xs muted">The photos are uploaded right after the order is sent. Many photos or very large files? Share a Google Drive folder below instead.</p>
          </div>
        </div>
        <div className="card mb-5">
          <div className="card-head">Or share a link <span className="text-xs font-normal muted">Google Drive: open the file or folder → Share → “Anyone with the link” → Copy link, then paste it here</span></div>
          <div className="grid gap-3 p-4">
            {files.map((x, i) => (
              <div key={i} className="grid gap-2 md:grid-cols-6">
                <input className="input md:col-span-3" placeholder="https://…" value={x.url} onChange={(e) => setFile(i, "url", e.target.value)} aria-label={`Link ${i + 1}`} />
                <input className="input md:col-span-2" placeholder="Name (optional)" value={x.originalName} onChange={(e) => setFile(i, "originalName", e.target.value)} aria-label={`Name of link ${i + 1}`} />
                <select className="input" value={x.fileFormat} onChange={(e) => setFile(i, "fileFormat", e.target.value)} aria-label={`Format of link ${i + 1}`}><Options list={["JPG", "PNG", "PSD", "TIFF", "RAW", "OTHER"]} /></select>
              </div>
            ))}
            {fileError && <div className="field-error">{errors[fileError][0]}</div>}
            <div><button type="button" className="btn-outline" disabled={files.length >= data.limits.maxLinks} onClick={() => setFiles([...files, emptyLink()])}><Plus size={16} /> Add another link</button></div>
          </div>
        </div>
        <div className="flex justify-end gap-2"><button type="button" className="btn-outline" onClick={() => router.back()}>Cancel</button><button className="btn-primary" disabled={busy}>{busy ? "Sending…" : "Place order"}</button></div>
      </form>
    </>
  );
}
