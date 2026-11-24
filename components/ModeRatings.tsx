"use client";

import { GAME_MODES } from "@/lib/modes";
import { ELO_START } from "@/lib/pvp";

export interface RatingRow {
  format: string;
  rating: number;
  wins: number;
  losses: number;
}

/**
 * A player's rating in each rated game mode, however they played it (async,
 * live, sealed, round by round). Modes they haven't played show the starting
 * rating, dimmed. Old per-format rows (sealed/rounds/live/group) are ignored.
 */
export default function ModeRatings({ ratings }: { ratings: RatingRow[] }) {
  const played = GAME_MODES.filter((m) => ratings.some((r) => r.format === m.id));
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
      {GAME_MODES.map((m) => {
        const r = ratings.find((x) => x.format === m.id);
        return (
          <div
            key={m.id}
            className={`rounded-xl border px-3 py-2.5 text-center ${r ? "border-neutral-800 bg-neutral-900/40" : "border-neutral-900 bg-neutral-950/40"}`}
          >
            <p className="truncate text-[10px] font-bold uppercase tracking-wider" style={{ color: r ? m.color : "#525252" }}>
              {m.emoji} {m.name}
            </p>
            <p className={`mt-0.5 font-mono text-xl font-extrabold ${r ? "text-white" : "text-neutral-700"}`}>{r ? r.rating : ELO_START}</p>
            <p className="text-[10px] text-neutral-500">{r ? `${r.wins}-${r.losses}` : m.available ? "unrated" : "soon"}</p>
          </div>
        );
      })}
      {played.length === 0 && (
        <p className="col-span-2 text-center text-[11px] text-neutral-600 sm:col-span-5">Play a rated head-to-head game to get your first rating.</p>
      )}
    </div>
  );
}
