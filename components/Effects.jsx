"use client";
// Visual effects used on the public site and in the app:
//   <Tilt>          a card that turns in 3D towards the mouse (with a light glare)
//   <LaserBeams />  moving laser light lines (put inside a "relative" box)
//   <Compare>       before/after picture slider
//   <SmartImage>    shows a picture from a link (Google Drive/Dropbox share links work) with a fallback
import { useRef, useState } from "react";
import { MoveHorizontal, ImageOff } from "lucide-react";
import { directImageUrl } from "@/lib/images";

const reduced = () => typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Tilt({ children, className = "", max = 10, glare = true }) {
  const ref = useRef(null);
  const [g, setG] = useState(null);
  const move = (e) => {
    const el = ref.current;
    if (!el || reduced()) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    el.style.transform = `perspective(900px) rotateX(${(0.5 - y) * max}deg) rotateY(${(x - 0.5) * max}deg) translateZ(0)`;
    if (glare) setG({ x: x * 100, y: y * 100 });
  };
  const leave = () => { if (ref.current) ref.current.style.transform = ""; setG(null); };
  return (
    <div ref={ref} onMouseMove={move} onMouseLeave={leave} className={`tilt relative ${className}`}>
      {children}
      {g && <span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[inherit]" style={{ background: `radial-gradient(circle at ${g.x}% ${g.y}%, rgba(255,255,255,.45), transparent 45%)` }} />}
    </div>
  );
}

export function LaserBeams() {
  return <div className="laser-beams" aria-hidden="true"><span /><span /><span /><span /></div>;
}

export function SmartImage({ src, alt, className = "" }) {
  const [failed, setFailed] = useState(false);
  const url = directImageUrl(src);
  if (!url || failed) {
    return (
      <div className={`flex flex-col items-center justify-center gap-1 bg-mint-100 text-xs text-slate-500 ${className}`}>
        <ImageOff size={20} />{url ? "Picture could not be loaded – check the link is public." : "No picture"}
      </div>
    );
  }
  return <img src={url} alt={alt} className={className} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} />;
}

/** Before/after slider. Without a "before" picture it shows only the "after" picture. */
export function Compare({ before, after, alt = "", className = "aspect-[4/3]", onFail }) {
  const [pos, setPos] = useState(50);
  const [bad, setBad] = useState({});
  const box = useRef(null);
  const b = directImageUrl(before);
  const a = directImageUrl(after);
  const drag = (clientX) => {
    const r = box.current.getBoundingClientRect();
    setPos(Math.min(100, Math.max(0, ((clientX - r.left) / r.width) * 100)));
  };
  if ((!a || bad.a) && onFail) { onFail(); return null; }
  if (!a || bad.a) return <SmartImage src={bad.a ? "" : a} alt={alt} className={className} />;
  if (!b || bad.b) return <SmartImage src={a} alt={alt} className={`${className} w-full object-cover`} />;
  return (
    <div ref={box} className={`compare ${className}`}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag(e.clientX); }}
      onPointerMove={(e) => { if (e.buttons) drag(e.clientX); }}>
      <img src={a} alt={`${alt} – after`} referrerPolicy="no-referrer" onError={() => setBad({ ...bad, a: true })} />
      <img src={b} alt={`${alt} – before`} referrerPolicy="no-referrer" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }} onError={() => setBad({ ...bad, b: true })} />
      <span className="absolute left-3 top-3 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-bold text-white">BEFORE</span>
      <span className="absolute right-3 top-3 rounded-full bg-brand px-2 py-0.5 text-[10px] font-bold text-white">AFTER</span>
      <div className="handle" style={{ left: `${pos}%` }}>
        <span className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-brand-dark shadow-lg"><MoveHorizontal size={18} /></span>
      </div>
      <input type="range" min="0" max="100" value={pos} onChange={(e) => setPos(Number(e.target.value))} aria-label="Move the before/after divider" className="absolute inset-x-0 bottom-0 h-6 w-full cursor-ew-resize opacity-0" />
    </div>
  );
}
