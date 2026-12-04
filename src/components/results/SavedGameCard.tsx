"use client";

import { PoolLabel } from "@/components/ui/TeamBadge";
import Icon from "@/components/ui/Icon";
import { splitRecap } from "@/domain/recap/recapShared";
import { useState } from "react";
import PlayerSilhouette from "@/components/ui/PlayerSilhouette";
import RecapBadge from "./RecapBadge";
import { shownResult, type GameRecord, type SavedRosterSlot } from "@/domain/gameRecord";
import { categoryName } from "@/domain/simulation/stats";

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function SavedLineup({ title, slots, accent }: { title: string; slots: SavedRosterSlot[]; accent: string }) {
  return (
    <div>
      <h4 className={`mb-2 text-xs font-bold uppercase tracking-widest ${accent}`}>{title}</h4>
      <ul className="flex flex-col gap-1">
        {slots.map((slot, i) => {
          const penalty = slot.rating - slot.effective_rating;
          return (
            <li
              key={`${slot.player_id}-${i}`}
              className="flex items-center gap-2 rounded-lg border border-neutral-800 bg-neutral-900/60 px-2.5 py-1.5"
            >
              <PlayerSilhouette
                teams={slot.team ? [slot.team] : undefined}
                number={slot.number ?? undefined}
                name={slot.name}
                className="h-7 w-7"
              />
              <span className="w-7 shrink-0 rounded bg-black/60 px-1 py-0.5 text-center text-3xs font-bold text-neutral-300">
                {slot.position_assigned}
              </span>
              <span className="min-w-0 flex-1 truncate text-xs font-semibold text-white">{slot.name}</span>
              <span className="shrink-0 font-mono text-2xs text-neutral-500">${slot.bid_amount}</span>
              <span className="shrink-0 font-mono text-2xs text-neutral-300">
                {slot.effective_rating}
                {penalty > 0 && <span className="text-red-400"> (-{penalty})</span>}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * One row of the profile's game history. Collapsed it's a scannable summary;
 * expanded it shows both lineups, the game-by-game series and the recap, all
 * read from the stored record rather than recomputed.
 */
export default function SavedGameCard({ game }: { game: GameRecord }) {
  const [open, setOpen] = useState(false);
  const won = game.user_won;

  return (
    <li className="overflow-hidden rounded-xl border border-neutral-800 bg-neutral-900/40">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-3 py-3 text-left transition hover:bg-neutral-900/80 sm:px-4"
      >
        <span
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
            won ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400"
          }`}
        >
          {won ? "W" : "L"}
        </span>

        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 items-center text-sm font-bold text-white">
            <PoolLabel id={game.category} name={categoryName(game.category)} />
            {game.opponent_name && (
              <span className="ml-1 min-w-0 shrink-0 truncate font-semibold text-neutral-400">
                &middot; vs {game.opponent_name}
              </span>
            )}
          </span>
          <span className="block text-2xs text-neutral-500">{formatDate(game.played_at)}</span>
        </span>

        <span className="shrink-0 text-right">
          <span className="block font-mono text-sm font-bold text-neutral-200">{shownResult(game)}</span>
          <span className="block text-2xs text-neutral-500">avg {Number(game.user_avg_rating).toFixed(1)}</span>
        </span>

        <span className="shrink-0 text-neutral-600">
          <Icon name={open ? "keyboard_arrow_up" : "keyboard_arrow_down"} />
        </span>
      </button>

      {open && (
        <div className="flex flex-col gap-5 border-t border-neutral-800 px-3 py-4 sm:px-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SavedLineup
              title={`Your Squad — avg ${Number(game.user_avg_rating).toFixed(1)}`}
              slots={game.user_roster ?? []}
              accent="text-brand-400"
            />
            <SavedLineup
              title={`CPU Squad — avg ${Number(game.cpu_avg_rating).toFixed(1)}`}
              slots={game.cpu_roster ?? []}
              accent="text-neutral-400"
            />
          </div>

          <div>
            <h4 className="mb-2 text-xs font-bold uppercase tracking-widest text-neutral-400">Series</h4>
            <div className="flex flex-col gap-1">
              {(game.series_log ?? []).map((g) => (
                <div
                  key={g.game}
                  className={`flex items-center justify-between rounded-lg border px-3 py-1.5 text-xs ${
                    g.user_win ? "border-brand-500/30 bg-brand-500/5" : "border-neutral-800 bg-neutral-900/50"
                  }`}
                >
                  <span className="text-neutral-500">Game {g.game}</span>
                  <span className="font-mono text-neutral-200">
                    You {g.user_score} &mdash; CPU {g.cpu_score}
                  </span>
                  <span className={g.user_win ? "text-emerald-400" : "text-red-500"}>
                    <Icon name={g.user_win ? "check" : "close"} />
                  </span>
                </div>
              ))}
            </div>
          </div>

          {game.recap_text && (
            <div>
              <div className="mb-2 flex items-center gap-2">
                <h4 className="text-xs font-bold uppercase tracking-widest text-neutral-400">Recap</h4>
                <RecapBadge source={game.recap_source} />
              </div>
              {(() => {
                const { headline, body } = splitRecap(game.recap_text);
                return (
                  <>
                    {headline && (
                      <p className="mb-1 font-recap text-base font-semibold uppercase tracking-[0.02em] text-white">
                        {headline}
                      </p>
                    )}
                    <p className="text-xs leading-relaxed text-neutral-400">{body}</p>
                  </>
                );
              })()}
            </div>
          )}
        </div>
      )}
    </li>
  );
}
