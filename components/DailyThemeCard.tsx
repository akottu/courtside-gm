"use client";

import { useMemo } from "react";
import Link from "next/link";
import { dailyTheme } from "@/lib/dailyThemes";

/**
 * The daily themed draft card on the home page. A new theme rotates each
 * day at midnight Eastern. No sign-in required, no leaderboard — just fun.
 */
export default function DailyThemeCard() {
  const { theme, dateLabel, pool } = useMemo(() => dailyTheme(), []);

  return (
    <section className="w-full rounded-2xl border border-neutral-700 bg-gradient-to-b from-neutral-800/60 to-transparent p-5 text-left">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-widest text-neutral-400">
            Daily Draft
          </h2>
          <p className="mt-1 text-xl font-extrabold text-white">
            <span className="mr-2">{theme.emoji}</span>
            {theme.name}
          </p>
          <p className="text-xs text-neutral-500">
            {theme.description}
          </p>
          <p className="mt-1 text-[11px] text-neutral-600">
            {pool.length} players in today&rsquo;s pool &middot; resets at midnight ET
          </p>
        </div>
        <Link
          href={`/draft?daily=${dateLabel}`}
          className="shrink-0 rounded-xl border border-neutral-600 bg-neutral-800 px-4 py-2.5 text-sm font-bold text-neutral-200 transition hover:border-amber-500 hover:text-amber-300 active:scale-[0.98]"
        >
          Play
        </Link>
      </div>
    </section>
  );
}
