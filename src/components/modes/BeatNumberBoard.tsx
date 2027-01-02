"use client";

import { playerLine } from "@/domain/types";
import Icon from "@/components/ui/Icon";
import { tierText } from "@/components/ui/tierStyle";
import { BTN_ROSTER, scoreDecides, type BeatPuzzle } from "@/domain/modes/beatTheNumber";
import { costOf, perfectBreakdown } from "@/domain/modes/perfectTeam";
import PerfectLineup from "./PerfectLineup";

/**
 * Power Golf's table: par and the team to beat, the five you've picked
 * with what they cost, and the fifteen on the market. Tap to add or drop.
 */
export default function BeatNumberBoard({
  puzzle,
  picked,
  toggle,
  locked,
}: {
  puzzle: BeatPuzzle;
  picked: number[];
  toggle: (id: number) => void;
  locked: boolean;
}) {
  const picks = puzzle.market.filter((p) => picked.includes(p.player.id));
  const full = picks.length === BTN_ROSTER;
  const spent = costOf(picks);
  const mine = perfectBreakdown(picks, puzzle.pool);
  const ahead = mine.score > puzzle.targetScore;
  const target = perfectBreakdown(
    puzzle.target.flatMap((e) => (e ? [{ player: e.player, price: 0 }] : [])),
    puzzle.pool,
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-ink-body">
        <p>
          Spent <span className="text-lg font-black font-money text-ink">${spent}</span> · par{" "}
          <span className="font-money font-bold text-violet-300">${puzzle.par}</span>
        </p>
        <p>
          Your power <span className="font-black font-power text-ink">{full ? mine.score.toFixed(1) : "—"}</span> vs{" "}
          <span className="font-black font-power text-ink">{puzzle.targetScore.toFixed(1)}</span>
          {/* Days before the score decided it (dice did) make no such promise. */}
          {full && scoreDecides(puzzle.id) && (
            <span className={`ml-2 text-xs font-bold ${ahead ? "text-success-soft" : "text-ink-muted"}`}>
              {ahead ? "· better: wins" : "· not better yet"}
            </span>
          )}
        </p>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <PerfectLineup title={`Your five · $${spent}`} breakdown={mine} />
        <PerfectLineup title="The team to beat" breakdown={target} />
      </div>

      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {puzzle.market.map(({ player, price }) => {
          const on = picked.includes(player.id);
          const blocked = !on && full;
          const rating = tierText(player.rating);
          return (
            <li key={player.id}>
              <button
                onClick={() => toggle(player.id)}
                disabled={locked || blocked}
                aria-pressed={on}
                className={`flex min-h-14 w-full items-center gap-3 rounded-xl border-2 px-3 py-2 text-left transition ${
                  on ? "border-violet-400 bg-violet-400/10" : "border-line bg-surface hover:border-line-bold"
                } disabled:cursor-not-allowed ${blocked ? "opacity-40" : ""}`}
              >
                <span
                  className={`w-9 text-center font-rating text-xl font-black ${rating.className}`}
                  style={rating.style}
                >
                  {player.rating}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="flex items-center gap-1 truncate font-player text-ink">
                    {player.name}
                    {on && <Icon name="check" className="text-violet-300" />}
                  </span>
                  <span className="truncate text-xs text-ink-muted">{playerLine(player)}</span>
                </span>
                <span className="text-lg font-black font-money text-accent-soft">${price}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
