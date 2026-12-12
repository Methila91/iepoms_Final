"use client";
// Public home page. EVERYTHING here comes live from the backend:
//   GET /api/public/site      → texts and pictures (edit lib/siteContent.js) + live numbers from the database
//   GET /api/public/services  → services and prices (Admin → Services)
// Change a price on the Services page and this page shows it within a few seconds, without reloading.
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Clock, Upload, ShieldCheck, Download, Sparkles, Layers, ScanLine, BadgeCheck, CircleCheck } from "lucide-react";
import { useApi } from "@/lib/client/hooks";
import { money, num } from "@/lib/client/format";
import { Tilt, LaserBeams, Compare } from "@/components/Effects";
import { Loading, Stars } from "@/components/ui";
import { ServicePicture } from "@/components/ServicePicture";

const STEPS = [
  { icon: Upload, title: "Send your order", text: "Pick the services, say how many images, and share a link to your photos." },
  { icon: BadgeCheck, title: "We confirm it", text: "We check the order and confirm the price and the expected delivery time." },
  { icon: ScanLine, title: "Editing + quality check", text: "An editor works on it, then a different person checks every result." },
  { icon: Download, title: "Download", text: "The finished files appear in your portal. Need changes? Ask for a revision." },
];

/** Shown in the hero when no main pictures are set yet: layered glass cards in 3D. */
function HeroScene() {
  return (
    <div className="scene relative mx-auto h-[380px] w-full max-w-md">
      <div className="float-3d absolute inset-0">
        <div className="glass absolute left-6 top-4 h-64 w-72 overflow-hidden rounded-3xl" style={{ transform: "translateZ(-40px)" }}>
          <div className="h-full w-full bg-linear-to-br from-[#bff6e4] via-[#e6fbff] to-[#c8f2ff]">
            <div className="absolute bottom-0 left-0 right-0 h-28 bg-linear-to-t from-[#7fdcc0] to-transparent" />
            <div className="absolute right-10 top-10 h-14 w-14 rounded-full bg-white/80 shadow-[0_0_40px_rgba(255,255,255,.9)]" />
            <div className="absolute bottom-10 left-8 h-24 w-24 rotate-45 rounded-2xl bg-[#5fd3b0]/70" />
            <div className="absolute bottom-6 left-28 h-32 w-32 rotate-45 rounded-2xl bg-[#3cbfa0]/70" />
          </div>
          <span className="absolute left-3 top-3 rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-bold text-brand-dark">AFTER</span>
        </div>
        <div className="glass laser-border absolute right-2 top-36 w-60 rounded-2xl p-4" style={{ transform: "translateZ(60px)" }}>
          <div className="text-xs font-semibold muted">Order ORD-0001</div>
          <div className="mt-1 font-bold">Product photos · 120 images</div>
          <div className="mt-3 grid grid-cols-4 gap-1">
            {["Received", "Editing", "QC", "Delivered"].map((s, i) => (
              <div key={s} className="text-center">
                <div className={`mx-auto h-1.5 rounded-full ${i < 3 ? "bg-brand" : "bg-mint-200"}`} />
                <div className="mt-1 text-[9px] muted">{s}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="glass absolute bottom-2 left-0 flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold" style={{ transform: "translateZ(90px)" }}>
          <CircleCheck className="text-brand" size={20} /> Quality check passed
        </div>
      </div>
      <p className="sr-only">Illustration: an order moving through editing and quality check.</p>
    </div>
  );
}

export default function Home() {
  const { data, error } = useApi("/api/public/site");
  const [heroFailed, setHeroFailed] = useState(false); // main picture could not load → show the 3D cards
  const { data: services } = useApi("/api/public/services");
  if (error) return <div className="mx-auto max-w-xl p-10 text-center"><p className="font-semibold">The website content could not be loaded.</p><p className="mt-1 text-sm muted">{error.message}</p></div>;
  if (!data) return <Loading />;
  const s = data.settings;
  const hasHeroPictures = s.heroAfterUrl && !heroFailed;

  return (
    <>
      {/* ------------------------------------------------ hero */}
      <section className="relative overflow-hidden">
        <div className="grid-glow absolute inset-0" />
        <LaserBeams />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-14 lg:grid-cols-2">
          <div>
            {s.heroBadge && <span className="chip"><Sparkles size={13} /> {s.heroBadge}</span>}
            <h1 className="mt-4 text-4xl font-extrabold leading-[1.1] tracking-tight md:text-5xl">
              <span className="bg-linear-to-r from-ink via-brand-dark to-[#0b7f8f] bg-clip-text text-transparent">{s.heroTitle}</span>
            </h1>
            {s.heroSubtitle && <p className="mt-5 max-w-xl text-lg text-ink/70">{s.heroSubtitle}</p>}
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/register" className="btn-primary !rounded-full !px-6 !py-3 text-base">Create a client account <ArrowRight size={18} /></Link>
              <Link href="/work" className="btn-outline !rounded-full !px-6 !py-3 text-base">See our work</Link>
            </div>
            {data.stats && (
              <div className="mt-8 flex flex-wrap gap-6 text-sm">
                <div><b className="text-2xl text-ink">{num(data.stats.images)}</b><div className="muted">images delivered</div></div>
                <div><b className="text-2xl text-ink">{num(data.stats.delivered)}</b><div className="muted">orders delivered</div></div>
                <div><b className="text-2xl text-ink">{num(data.stats.services)}</b><div className="muted">services</div></div>
              </div>
            )}
          </div>
          {hasHeroPictures ? (
            <Tilt max={8} className="laser-border glass rounded-3xl p-2">
              <Compare before={s.heroBeforeUrl} after={s.heroAfterUrl} alt={s.heroTitle} className="aspect-[4/3] w-full overflow-hidden rounded-2xl" onFail={() => setTimeout(() => setHeroFailed(true), 0)} />
            </Tilt>
          ) : <HeroScene />}
        </div>
      </section>

      {/* ------------------------------------------------ services */}
      <section id="services" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-12">
        <div className="mb-8 text-center">
          <span className="chip"><Layers size={13} /> Services</span>
          <h2 className="mt-3 text-3xl font-extrabold">What we can do for your pictures</h2>
          <p className="mt-2 text-sm muted">Prices per image, straight from our order system.</p>
        </div>
        {!services && <Loading />}
        {services && !services.length && <p className="text-center muted">No services are listed yet.</p>}
        <div className="grid gap-10">
          {(services || []).map((g) => (
            <div key={g.category}>
              <h3 className="flex items-center gap-3 font-bold text-brand-dark"><span className="laser-line h-0.5 w-8" />{g.category}{g.isNew && <span className="chip !py-0.5 !text-[10px]">NEW</span>}</h3>
              <p className="mb-4 ml-11 text-sm muted">{g.description}</p>
              <div className="scene grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {g.services.map((x) => (
                  <Tilt key={x.id} className="card flex h-full flex-col overflow-hidden">
                    <ServicePicture src={x.picture} name={x.name} category={g.category} />
                    <div className="flex flex-1 flex-col p-5">
                      <h4 className="pop-sm text-lg font-bold">{x.name}</h4>
                      {x.description && <p className="mt-1 flex-1 text-sm muted">{x.description}</p>}
                      <div className="pop-sm mt-4 flex items-end justify-between">
                        <span className="text-sm muted">from <b className="text-2xl text-ink">{money(x.unitPrice)}</b> / image</span>
                        <span className="chip"><Clock size={12} /> ~{x.turnaroundHours} h</span>
                      </div>
                    </div>
                  </Tilt>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------ our work (only when the company has added pictures) */}
      {data.featured.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 py-12">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="chip"><ScanLine size={13} /> Our work</span>
              <h2 className="mt-3 text-3xl font-extrabold">Before &amp; after</h2>
              {s.portfolioIntro && <p className="mt-2 text-sm muted">{s.portfolioIntro}</p>}
            </div>
            <Link href="/work" className="btn-outline !rounded-full">See all work <ArrowRight size={16} /></Link>
          </div>
          <div className="scene grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {data.featured.map((p) => (
              <Tilt key={p.id} max={6} className="card overflow-hidden p-2">
                <Compare before={p.beforeUrl} after={p.afterUrl} alt={p.title} className="aspect-[4/3] w-full overflow-hidden rounded-xl" />
                <div className="px-2 pb-1 pt-3"><div className="font-semibold">{p.title}</div><div className="text-xs muted">{p.category}</div></div>
              </Tilt>
            ))}
          </div>
        </section>
      )}

      {/* ------------------------------------------------ client reviews (only when there are some) */}
      {data.reviews && data.reviews.count > 0 && (
        <section className="mx-auto max-w-6xl px-4 py-12">
          <div className="mb-8 text-center">
            <span className="chip">★ Client reviews</span>
            <h2 className="mt-3 text-3xl font-extrabold">What our clients say</h2>
            <p className="mt-2 text-sm muted"><Stars value={data.reviews.average} /> <b className="ml-1 text-ink">{data.reviews.average}</b> out of 5 · {data.reviews.count} review{data.reviews.count === 1 ? "" : "s"} from clients of this order system</p>
          </div>
          <div className="scene grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.reviews.latest.map((r) => (
              <Tilt key={r.id} max={6} className="card flex flex-col p-5">
                <Stars value={r.rating} />
                <p className="mt-2 flex-1 text-sm text-ink/80">{r.comment ? `“${r.comment}”` : <span className="muted">Rated {r.rating} out of 5.</span>}</p>
                <div className="mt-3 text-sm font-semibold">{r.name}{r.company ? <span className="font-normal muted"> · {r.company}</span> : null}</div>
                {r.service && <div className="text-xs muted">{r.service}</div>}
              </Tilt>
            ))}
          </div>
        </section>
      )}

      {/* ------------------------------------------------ how it works */}
      <section id="how" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-12">
        <div className="mb-10 text-center">
          <span className="chip"><ShieldCheck size={13} /> How it works</span>
          <h2 className="mt-3 text-3xl font-extrabold">From upload to download, step by step</h2>
        </div>
        <div className="relative">
          <div className="laser-line absolute left-[12%] right-[12%] top-7 hidden md:block" />
          <div className="relative grid gap-6 md:grid-cols-4">
            {STEPS.map((step, i) => (
              <div key={step.title} className="text-center">
                <div className="glass laser-border relative mx-auto flex h-14 w-14 items-center justify-center rounded-2xl text-brand-dark"><step.icon size={24} /></div>
                <div className="mt-3 text-xs font-bold text-brand-dark">STEP {i + 1}</div>
                <h3 className="font-bold">{step.title}</h3>
                <p className="mx-auto mt-1 max-w-56 text-sm muted">{step.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------ about + call to action */}
      <section className="mx-auto max-w-6xl px-4 py-12">
        <div className="glass laser-border relative overflow-hidden rounded-3xl p-8 md:p-12">
          <LaserBeams />
          <div className="relative grid items-center gap-8 md:grid-cols-[1.4fr_1fr]">
            <div>
              {s.aboutTitle && <h2 className="text-3xl font-extrabold">{s.aboutTitle}</h2>}
              {s.aboutText && <p className="mt-3 whitespace-pre-line text-ink/75">{s.aboutText}</p>}
            </div>
            <div className="flex flex-col gap-3 md:items-end">
              <Link href="/register" className="btn-primary !rounded-full !px-6 !py-3 text-base">Start your first order <ArrowRight size={18} /></Link>
              <Link href="/login" className="text-sm font-semibold text-brand-dark hover:underline">Already a client? Sign in</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
