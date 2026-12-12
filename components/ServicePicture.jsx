"use client";
// The picture at the top of a service card. Without a picture (or if it cannot be loaded) it shows a
// calm tile with an icon for the category, never an error text, because visitors see it.
import { useState } from "react";
import { Home, Heart, Gem, ShoppingBag, UserRound, ImageIcon } from "lucide-react";

const ICONS = [[/real estate/i, Home], [/wedding/i, Heart], [/jewel/i, Gem], [/e-?commerce/i, ShoppingBag], [/photographer|retouch/i, UserRound]];

export function ServicePicture({ src, name, category, className = "aspect-[16/10]" }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    const Icon = (ICONS.find(([re]) => re.test(category || "")) || [null, ImageIcon])[1];
    return (
      <div className={`flex items-center justify-center bg-gradient-to-br from-mint-100 via-white to-mint-200 text-brand-dark/70 ${className}`} aria-hidden="true">
        <Icon size={38} strokeWidth={1.5} />
      </div>
    );
  }
  return <img src={src} alt={`${name}: example`} className={`w-full object-cover ${className}`} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} />;
}
