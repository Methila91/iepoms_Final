"use client";
// Photo upload. The photos go to the backend as multipart/form-data; the backend checks each file,
// saves it in the upload folder and records it with Prisma (table media_files).
//   <UploadZone endpoint="/api/orders/12/files/upload" onDone={(files) => …} />   drag & drop or click
import { useRef, useState } from "react";
import toast from "react-hot-toast";
import { ImagePlus, LoaderCircle } from "lucide-react";
import { api } from "@/lib/client/api";

const ACCEPT = "image/jpeg,image/png,image/webp,image/gif";

export async function uploadFiles(endpoint, fileList) {
  const form = new FormData();
  Array.from(fileList).forEach((f) => form.append("file", f));
  return api(endpoint, { method: "POST", body: form });
}

export function UploadZone({ endpoint, onDone, multiple = true, label = "Drop pictures here or click to choose", small = false }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const send = async (files) => {
    if (!files || !files.length) return;
    setBusy(true);
    try {
      const r = await uploadFiles(endpoint, files);
      toast.success(r.message);
      if (onDone) await onDone(r.files);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };
  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); send(e.dataTransfer.files); }}
      onClick={() => !busy && input.current && input.current.click()}
      role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") input.current.click(); }}
      className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed text-center transition ${small ? "p-3" : "p-6"} ${over ? "border-brand bg-mint-100" : "border-mint-200 bg-white/60 hover:border-brand"}`}>
      {busy ? <LoaderCircle className="animate-spin text-brand" /> : <ImagePlus className="text-brand" />}
      <span className="text-sm font-semibold">{busy ? "Uploading…" : label}</span>
      {!small && <span className="text-xs muted">JPG, PNG, WEBP or GIF</span>}
      <input ref={input} type="file" accept={ACCEPT} multiple={multiple} className="hidden" onChange={(e) => send(e.target.files)} />
    </div>
  );
}
