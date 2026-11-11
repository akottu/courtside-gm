"use client";

import { useEffect, useMemo, useState } from "react";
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
 * Compact one-line "Best Team Today" showing the top winning daily draft team.
 * Renders nothing when no one has won today's daily draft yet.
 */
export default function BestTeamToday() {
  const { theme, dateLabel } = useMemo(() => dailyTheme(), []);
  const [best, setBest] = useState<BestTeam | null>(null);

  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    void (async () => {
      // Today's midnight Eastern as a UTC Date for Supabase queries.
      // We parse the Eastern local time, zero the hours, then adjust back to UTC.
      const now = new Date();
      const inEastern = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" }));
      const diffMs = now.getTime() - inEastern.getTime(); // UTC - Eastern offset
      inEastern.setHours(0, 0, 0, 0); // midnight Eastern (in fake-UTC)
      const todayStart = new Date(inEastern.getTime() + diffMs); // convert back to real UTC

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
  }, [dateLabel, theme.id]);

  if (!best) return null;

  return (
    <div className="flex w-full items-center justify-between rounded-xl border border-neutral-800 bg-neutral-900/60 px-4 py-2.5">
      <div className="flex items-center gap-2">
        <span className="text-[10px] font-bold uppercase tracking-widest text-neutral-500">Best Today</span>
        <Avatar name={best.displayName} url={best.avatarUrl} size={18} />
        <span className="text-[11px] text-neutral-400">
          <span className="font-bold text-white">{best.displayName}</span>
          {" "}{theme.name}
        </span>
      </div>
      <div className="text-right">
        <span className="text-lg font-extrabold text-amber-400">{best.avgRating.toFixed(1)}</span>
        <span className="ml-1.5 text-[11px] text-neutral-500">{best.seriesResult}</span>
      </div>
    </div>
  );
}
