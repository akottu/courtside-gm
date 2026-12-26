"use client";

import { useEffect, useRef, useState } from "react";
import { parseStyle, wornHeader } from "@/domain/progression/cosmetics";
import { BannerArt } from "./HeaderBanner";

/** Full under the rank, avatar and name; faint under the numbers on the right, gone at the edge. */
const MASK = "linear-gradient(90deg, #000 0%, #000 30%, rgba(0,0,0,0.35) 70%, transparent 100%)";

/**
 * A GM's banner behind their row in standings and leaderboards, softened and faded under the numbers so they read.
 * A tier V banner moves (BannerArt), but only while its row is on screen. Put it first in a row that is
 * `relative overflow-hidden`; `style` is the profile's avatar_url.
 */
export default function RowHeader({ style }: { style: string | null | undefined }) {
  const header = wornHeader(parseStyle(style));
  const ref = useRef<HTMLSpanElement>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || !header || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, [header]);
  if (!header) return null;
  return (
    <span ref={ref} className={`absolute inset-0 rounded-[inherit] ${inView ? "" : "banner-still"}`} aria-hidden>
      <BannerArt header={header} className="opacity-60" mask={MASK} />
    </span>
  );
}
