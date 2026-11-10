"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import { dailyTheme } from "@/lib/dailyThemes";
import { supabase } from "@/lib/supabase";

interface BestTeam {
  displayName: string;
  avatarUrl: string | null;
  avgRating: number;
  seriesResult: string;
}

/**
 * The daily themed draft card on the home page. A new theme rotates each
 * day at midnight Eastern. Shows the best team drafted today.
 */
export default function DailyThemeCard() {
  const { theme, dateLabel, pool } = useMemo(() => dailyTheme(), []);
  const [best, setBest] = useState<BestTeam | null>(null);

  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;

    void (async () => {
      // Find the best winning team for today's daily draft
      // Daily games are stored with category = theme.id, played today
      const now = new Date();
      const eastern = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" }));
      const todayStart = new Date(eastern);
      todayStart.setHours(0, 0, 0, 0);

      const { data } = await supabase
        .from("games")
        .select("user_avg_rating, series_result, user_won, profiles!inner(display_name, avatar_url)")
        .eq("category", theme.id)
        .eq("user_won", true)
        .gte("played_at", todayStart.toISOString())
        .order("user_avg_rating", { ascending: false })
        .limit(1);

      if (cancelled || !data || data.length === 0) return;

      const row = data[0] as unknown as {
        user_avg_rating: number;
        series_result: string;
        profiles: { display_name: string; avatar_url: string | null };
      };

      setBest({
        displayName: row.profiles?.display_name ?? "GM",
        avatarUrl: row.profiles?.avatar_url ?? null,
        avgRating: row.user_avg_rating,
        seriesResult: row.series_result,
      });
    })();

    return () => { cancelled = true; };
  }, [dateLabel]);

  return (
    <section className="w-full rounded-2xl border border-neutral-700 bg-gradient-to-b from-neutral-800/60 to-transparent p-5 text-left">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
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

          {/* Best team today */}
          {best && (
            <div className="mt-2 flex items-center gap-2 rounded-lg bg-amber-500/5 px-2.5 py-1.5">
              <Avatar name={best.displayName} url={best.avatarUrl} size={20} />
              <span className="text-[11px] text-neutral-400">
                <span className="font-bold text-amber-400">{best.displayName}</span>
                {" "}drafted a {best.avgRating.toFixed(1)} team ({best.seriesResult})
              </span>
            </div>
          )}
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
