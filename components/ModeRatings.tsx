"use client";

import { EmojiIcon } from "@/components/Icon";
import { RATING_BOARDS } from "@/lib/modes";
import { ELO_START } from "@/lib/pvp";

export interface RatingRow {
  format: string;
  rating: number;
  wins: number;
  losses: number;
}

/**
 * A player's rating in each rated game mode, however they played it (async,
 * live, sealed, round by round), plus the two group modes. Standard across
 * the top, the rest underneath, like the mode picker. Modes they haven't
 * played show the starting rating, dimmed. Old per-format rows
 * (sealed/rounds/live/group) are ignored.
 */
export default function ModeRatings({ ratings }: { ratings: RatingRow[] }) {
  const played = RATING_BOARDS.filter((m) => ratings.some((r) => r.format === m.id));
  return (
    <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
      {RATING_BOARDS.map((m, i) => {
        const r = ratings.find((x) => x.format === m.id);
        return (
          <div
            key={m.id}
            className={`min-w-0 rounded-xl border px-2 py-2.5 text-center ${i === 0 ? "col-span-4 sm:col-span-8" : ""} ${
              r ? "border-neutral-800 bg-neutral-900/40" : "border-neutral-900 bg-neutral-950/40"
            }`}
          >
            <p className="truncate text-[10px] font-bold uppercase tracking-wider" style={{ color: r ? m.color : "#525252" }}>
              <EmojiIcon emoji={m.emoji} /> {i === 0 ? m.name : m.short}
            </p>
            <p className={`mt-0.5 font-mono text-xl font-extrabold ${r ? "text-white" : "text-neutral-700"}`}>{r ? r.rating : ELO_START}</p>
            <p className="text-[10px] text-neutral-500">{r ? `${r.wins}-${r.losses}` : "unrated"}</p>
          </div>
        );
      })}
      {played.length === 0 && (
        <p className="col-span-4 text-center text-[11px] text-neutral-600 sm:col-span-8">Play a rated game against people to get your first rating.</p>
      )}
    </div>
  );
}
