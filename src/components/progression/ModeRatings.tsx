"use client";

import { EmojiIcon } from "@/components/ui/Icon";
import { RATING_BOARD_GROUPS, RATING_BOARDS_IN_ORDER } from "@/domain/modes/catalog";
import { ELO_START } from "@/domain/pvp/pvp";

import type { ModeRatingRow } from "@/hooks/useModeRatings";

type RatingRow = ModeRatingRow;

/** The main mode's rating: a full-width, bigger card wherever the grid has two or more columns. */
const FEATURED_BOARD = "standard";

/**
 * How many games moved this rating. Not a W–L: Daily Draft and Weekly
 * Challenge games, and games from before a mode was rated, don't count, so a
 * record here wouldn't match the player's record anywhere else.
 */
function ratedGames(r: RatingRow): string {
  const n = r.wins + r.losses;
  return n === 1 ? "1 rated game" : `${n} rated games`;
}

/**
 * A player's rating in each rated game mode, however they played it (async,
 * live, sealed, round by round), in the order the Modes tab and New game list
 * the modes (Runs, Daily puzzles, Heads up, Group). Modes they haven't played
 * show as unrated. Old per-format rows (sealed/rounds/live/group) are ignored.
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
  const played = RATING_BOARDS_IN_ORDER.filter((m) => ratings.some((r) => r.format === m.id));

  if (variant === "list") {
    if (played.length === 0)
      return <p className="text-sm text-neutral-400">Play a rated game to get your first rating.</p>;
    return (
      <ul className="flex flex-col">
        {played.map((m) => {
          const r = ratings.find((x) => x.format === m.id)!;
          return (
            <li key={m.id} className="flex items-center gap-2.5 border-b border-neutral-900 py-2.5 last:border-0">
              <EmojiIcon emoji={m.emoji} style={{ color: m.color }} />
              <span className="min-w-0 flex-1 truncate text-sm font-semibold text-white">{m.name}</span>
              <span className="w-12 text-right font-num text-sm font-bold text-white">{r.rating}</span>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {RATING_BOARD_GROUPS.map((group) => (
        <div key={group.kind} className="flex flex-col gap-2">
          <h3 className="text-sm font-extrabold text-white">{group.name}</h3>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(230px,1fr))]">
            {group.boards.map((m) => {
              const r = ratings.find((x) => x.format === m.id);
              const featured = m.id === FEATURED_BOARD;
              return (
                <div
                  key={m.id}
                  className={`flex items-center rounded-[14px] border ${featured ? "col-span-full gap-3.5 px-4 py-4" : "gap-2.5 px-3 py-3"} ${r ? "border-neutral-800 bg-[#0f0f0f]" : "border-neutral-900 bg-[#0b0b0b]"}`}
                >
                  <EmojiIcon
                    emoji={m.emoji}
                    className={`shrink-0 ${featured ? "text-[30px]" : "text-[22px]"}`}
                    style={{ color: r ? m.color : "#525252" }}
                  />
                  <div className="min-w-0 flex-1">
                    <p
                      className={`truncate font-bold ${featured ? "text-lg" : "text-sm"} ${r ? "text-white" : "text-neutral-500"}`}
                    >
                      {m.name}
                    </p>
                    <p className="text-xs text-neutral-400">{r ? ratedGames(r) : "Not played yet"}</p>
                  </div>
                  <div className="text-right">
                    <p
                      className={`font-bignum font-bold ${featured ? "text-[28px]" : "text-[17px]"} ${r ? "text-white" : "text-neutral-600"}`}
                    >
                      {r ? r.rating : ELO_START}
                    </p>
                    {!r && <p className="text-2xs font-bold text-neutral-600">Unrated</p>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
      {played.length === 0 && (
        <p className="text-sm text-neutral-400">
          Play a rated game, against people or the CPU, to get your first rating.
        </p>
      )}
    </div>
  );
}
