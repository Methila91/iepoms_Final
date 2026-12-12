"use client";
// "Our Work" gallery — GET /api/public/portfolio?category=… (published items, managed on Admin → Our Work gallery).
// Anyone can see it: visitors, signed-in clients and staff.
import { useState } from "react";
import { ScanLine } from "lucide-react";
import { useApi } from "@/lib/client/hooks";
import { Tilt, Compare, LaserBeams } from "@/components/Effects";
import { Loading, Modal } from "@/components/ui";

export default function WorkPage() {
  const [category, setCategory] = useState("");
  const [open, setOpen] = useState(null);
  const { data, error } = useApi(`/api/public/portfolio${category ? `?category=${encodeURIComponent(category)}` : ""}`);
  return (
    <>
      <section className="relative overflow-hidden">
        <div className="grid-glow absolute inset-0" />
        <LaserBeams />
        <div className="relative mx-auto max-w-6xl px-4 pb-8 pt-14 text-center">
          <span className="chip"><ScanLine size={13} /> Our work</span>
          <h1 className="mt-3 text-4xl font-extrabold">Before &amp; after</h1>
          {data && data.intro && <p className="mx-auto mt-3 max-w-2xl text-ink/70">{data.intro}</p>}
          <p className="mt-2 text-xs muted">Drag the divider on a picture to compare.</p>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-4">
        {error && <p className="text-center muted">{error.message}</p>}
        {data && data.categories.length > 1 && (
          <div className="mb-8 flex flex-wrap justify-center gap-2">
            <button onClick={() => setCategory("")} className={`rounded-full px-4 py-1.5 text-sm font-semibold ${!category ? "bg-brand text-white shadow" : "glass"}`}>All</button>
            {data.categories.map((c) => (
              <button key={c.name} onClick={() => setCategory(c.name)} className={`rounded-full px-4 py-1.5 text-sm font-semibold ${category === c.name ? "bg-brand text-white shadow" : "glass"}`}>{c.name} <span className="opacity-70">{c.count}</span></button>
            ))}
          </div>
        )}
        {!data && !error && <Loading />}
        {data && !data.items.length && <div className="card p-10 text-center muted">No pictures have been published yet.</div>}
        <div className="scene grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {(data ? data.items : []).map((p) => (
            <Tilt key={p.id} max={6} className="card overflow-hidden p-2">
              <Compare before={p.beforeUrl} after={p.afterUrl} alt={p.title} className="aspect-[4/3] w-full overflow-hidden rounded-xl" />
              <div className="flex items-start justify-between gap-2 px-2 pb-1 pt-3">
                <div><div className="font-semibold">{p.title}</div><div className="text-xs muted">{p.category}</div></div>
                <button className="text-xs font-semibold text-brand-dark hover:underline" onClick={() => setOpen(p)}>Enlarge</button>
              </div>
            </Tilt>
          ))}
        </div>
      </section>
      <Modal title={open ? open.title : ""} open={!!open} onClose={() => setOpen(null)} wide>
        {open && (
          <>
            <Compare before={open.beforeUrl} after={open.afterUrl} alt={open.title} className="aspect-[4/3] w-full overflow-hidden rounded-xl" />
            {open.description && <p className="mt-3 text-sm">{open.description}</p>}
          </>
        )}
      </Modal>
    </>
  );
}
