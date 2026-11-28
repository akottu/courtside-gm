"use client";

import { useEffect, useState } from "react";
import { EmojiIcon } from "@/components/ui/Icon";
import { RATING_BOARDS } from "@/domain/modes/modes";
import { ELO_START } from "@/domain/pvp/pvp";
import { ratingTier } from "@/domain/players/ratingTiers";
import { supabase } from "@/data/supabase";

export interface RatingRow {
  format: string;
  rating: number;
  wins: number;
  losses: number;
}

/** A player's rating rows (null while loading). */
export function useRatings(userId: string | null): RatingRow[] | null {
  const [rows, setRows] = useState<RatingRow[] | null>(null);
  useEffect(() => {
    if (!userId || !supabase) return;
    let cancelled = false;
    void supabase
      .from("ratings")
      .select("format, rating, wins, losses")
      .eq("user_id", userId)
      .then(({ data }) => {
        if (!cancelled) setRows((data ?? []) as RatingRow[]);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);
  return rows;
}

/**
 * A player's rating in each rated game mode, however they played it (async,
 * live, sealed, round by round), plus the two group modes, each with its
 * tier. Modes they haven't played show as unrated. Old per-format rows
 * (sealed/rounds/live/group) are ignored.
 *
 * "grid": cards, for profiles. "list": compact rows, for the Online page's
 * side panel (played modes only).
 */
export default function ModeRatings({
  ratings,
  variant = "grid",
}: {
  ratings: RatingRow[];
  variant?: "grid" | "list";
}) {
  const played = RATING_BOARDS.filter((m) => ratings.some((r) => r.format === m.id));

  if (variant === "list") {
    if (played.length === 0)
      return <p className="text-sm text-neutral-400">Play a rated game to get your first rating.</p>;
    return (
      <ul className="flex flex-col">
        {played.map((m) => {
          const r = ratings.find((x) => x.format === m.id)!;
          const tier = ratingTier(r.rating);
          return (
            <li key={m.id} className="flex items-center gap-2.5 border-b border-neutral-900 py-2.5 last:border-0">
              <EmojiIcon emoji={m.emoji} style={{ color: m.color }} />
              <span className="min-w-0 flex-1 truncate text-sm font-semibold text-white">{m.name}</span>
              <span className={`text-xs font-bold ${tier.text}`}>{tier.name}</span>
              <span className="w-12 text-right font-mono text-sm font-bold text-white">{r.rating}</span>
              <span className="w-12 text-right font-mono text-xs text-neutral-400">
                {r.wins}-{r.losses}
              </span>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(230px,1fr))]">
      {RATING_BOARDS.map((m) => {
        const r = ratings.find((x) => x.format === m.id);
        const tier = r ? ratingTier(r.rating) : null;
        return (
          <div
            key={m.id}
            className={`flex items-center gap-2.5 rounded-[14px] border px-3 py-3 ${r ? "border-neutral-800 bg-[#0f0f0f]" : "border-neutral-900 bg-[#0b0b0b]"}`}
          >
            <EmojiIcon emoji={m.emoji} className="shrink-0 text-[22px]" style={{ color: r ? m.color : "#525252" }} />
            <div className="min-w-0 flex-1">
              <p className={`truncate text-sm font-bold ${r ? "text-white" : "text-neutral-500"}`}>{m.name}</p>
              <p className="text-xs text-neutral-400">{r ? `${r.wins}-${r.losses}` : "Not played yet"}</p>
            </div>
            <div className="text-right">
              <p className={`font-mono text-[17px] font-bold ${r ? "text-white" : "text-neutral-600"}`}>
                {r ? r.rating : ELO_START}
              </p>
              <p className={`text-[11px] font-bold ${tier ? tier.text : "text-neutral-600"}`}>
                {tier ? tier.name : "Unrated"}
              </p>
            </div>
          </div>
        );
      })}
      {played.length === 0 && (
        <p className="text-sm text-neutral-400 sm:col-span-full">
          Play a rated game, against people or the CPU, to get your first rating.
        </p>
      )}
    </div>
  );
}
