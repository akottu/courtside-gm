"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/AuthContext";
import { currentFeaturedMode, featuredTimeLeft } from "@/lib/featuredMode";

/**
 * Rotating featured mode card on the home page. Shows the current week's
 * featured mode with a countdown, description, and play button.
 * Rotates weekly (Sunday midnight ET).
 */
export default function FeaturedModeCard() {
  const { user, loading, signInWithGoogle } = useAuth();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  const featured = useMemo(() => currentFeaturedMode(now), [now]);
  const { mode } = featured;

  return (
    <section
      className="relative w-full overflow-hidden rounded-2xl border p-5 text-left"
      style={{
        borderColor: `${mode.color}40`,
        background: `linear-gradient(135deg, ${mode.color}08, transparent 60%)`,
      }}
    >
      {/* Badge */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-lg">{mode.emoji}</span>
            <span
              className="rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest"
              style={{ background: `${mode.color}20`, color: mode.color }}
            >
              Featured Mode
            </span>
          </div>
          <h2 className="mt-2 text-xl font-extrabold text-white">{mode.name}</h2>
          <p className="mt-0.5 text-sm font-medium" style={{ color: mode.color }}>
            {mode.tagline}
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-neutral-400">{mode.description}</p>
          <p className="mt-2 text-[11px] text-neutral-600">
            Resets in {featuredTimeLeft(featured.endsAt, now)} · Weekly rotation
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2">
          {loading ? null : user ? (
            <Link
              href={mode.href(featured.week)}
              className="rounded-xl px-4 py-2.5 text-sm font-bold text-black transition hover:opacity-90 active:scale-[0.98]"
              style={{ background: mode.color }}
            >
              Play
            </Link>
          ) : (
            <button
              onClick={() => void signInWithGoogle()}
              className="rounded-xl px-4 py-2.5 text-sm font-bold text-black transition hover:opacity-90 active:scale-[0.98]"
              style={{ background: mode.color }}
            >
              Sign in
            </button>
          )}
        </div>
      </div>

      {/* Coming next teaser */}
      <p className="mt-3 border-t border-neutral-800/50 pt-2 text-[10px] text-neutral-600">
        Coming soon: more featured modes in the rotation
      </p>
    </section>
  );
}
