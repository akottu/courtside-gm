"use client";

import { useMemo, useState } from "react";
import PlayerCard from "@/components/draft/PlayerCard";
import Icon from "@/components/ui/Icon";
import { tierText } from "@/components/ui/tierStyle";
import {
  bestTeam,
  costOf,
  PERFECT_BUDGET,
  PERFECT_ROSTER,
  perfectRoster,
  perfectScore,
  percentOfPerfect,
  type PricedPlayer,
} from "@/domain/modes/perfectTeam";

interface Props {
  priced: PricedPlayer[];
  category: string;
  /** Called once with the result when the team is locked in. */
  onLockIn?: (result: { score: number; best: number; percent: number }) => void;
  /** Buttons for after the reveal (another puzzle, another pool). */
  actions?: React.ReactNode;
}

/**
 * The Perfect Team puzzle: tap players to add or drop them, five within the
 * budget, then lock in to see the best team the money could have bought.
 */
export default function PerfectTeamBoard({ priced, category, onLockIn, actions }: Props) {
  const [picked, setPicked] = useState<number[]>([]);
  const [locked, setLocked] = useState(false);
  const picks = priced.filter((p) => picked.includes(p.player.id));
  const spent = costOf(picks);
  const left = PERFECT_BUDGET - spent;
  const full = picks.length === PERFECT_ROSTER;
  const score = full ? perfectScore(picks, category) : null;
  const best = useMemo(() => (locked ? bestTeam(priced, category) : null), [locked, priced, category]);
  const percent = best && score !== null ? percentOfPerfect(score, best.score) : null;

  function toggle(id: number) {
    if (locked) return;
    setPicked((now) => (now.includes(id) ? now.filter((x) => x !== id) : [...now, id]));
  }

  function lockIn() {
    if (!full || score === null) return;
    setLocked(true);
    const b = bestTeam(priced, category);
    onLockIn?.({ score, best: b.score, percent: percentOfPerfect(score, b.score) });
  }

  const roster = perfectRoster(picks);
  const bestIds = new Set(best?.picks.map((p) => p.player.id) ?? []);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-800 bg-surface px-4 py-3">
        <p className="text-sm text-neutral-300">
          <span className="font-bold text-white">
            ${left} of ${PERFECT_BUDGET} left
          </span>{" "}
          · {picks.length} of {PERFECT_ROSTER} picked
        </p>
        <p className="text-sm text-neutral-300">
          Team score{" "}
          <span className="text-lg font-black tabular-nums text-white">{score === null ? "—" : score.toFixed(1)}</span>
        </p>
      </div>

      {locked && best && percent !== null && score !== null && (
        <div className="flex flex-col gap-2 rounded-2xl border border-brand-500/40 bg-brand-tint px-5 py-4 text-center">
          <p className="text-3xl font-black text-white">
            {percent === 100 ? "Perfect team!" : `${(best.score - score).toFixed(1)} short of perfect`}
          </p>
          <p className="text-sm text-neutral-300">
            You built {score.toFixed(1)}. The best ${PERFECT_BUDGET} could buy was {best.score.toFixed(1)}
            {percent === 100 ? ", and you found it." : ` (you got ${percent}% of it), marked with a star below.`}
          </p>
          {actions && <div className="mt-2 flex flex-wrap justify-center gap-2">{actions}</div>}
        </div>
      )}

      <section aria-label="Your five" className="grid grid-cols-1 gap-2 sm:grid-cols-5">
        {roster.map((entry, i) =>
          entry ? (
            <PlayerCard key={entry.player.id} player={entry.player} size="row" slotIndex={i} />
          ) : (
            <div
              key={i}
              className="flex min-h-12 items-center justify-center rounded-xl border-2 border-dashed border-neutral-800 text-xs text-neutral-500"
            >
              Open
            </div>
          ),
        )}
      </section>

      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {priced.map(({ player, price }) => {
          const on = picked.includes(player.id);
          const blocked = !on && (full || price > left);
          const rating = tierText(player.rating);
          return (
            <li key={player.id}>
              <button
                onClick={() => toggle(player.id)}
                disabled={locked || blocked}
                aria-pressed={on}
                className={`flex min-h-14 w-full items-center gap-3 rounded-xl border-2 px-3 py-2 text-left transition ${
                  on ? "border-brand-500 bg-brand-selected" : "border-neutral-800 bg-surface hover:border-neutral-600"
                } disabled:cursor-not-allowed ${blocked ? "opacity-40" : ""}`}
              >
                <span className={`w-9 text-center text-xl font-black ${rating.className}`} style={rating.style}>
                  {player.rating}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="flex items-center gap-1 truncate font-bold text-white">
                    {player.name}
                    {locked && bestIds.has(player.id) && <Icon name="star" className="text-brand-400" />}
                  </span>
                  <span className="truncate text-xs text-neutral-400">
                    {player.positions.join("/")} · {player.teams[0] ?? ""} · {player.era}
                  </span>
                </span>
                <span className="text-lg font-black tabular-nums text-brand-300">${price}</span>
              </button>
            </li>
          );
        })}
      </ul>

      {!locked && (
        <button
          onClick={lockIn}
          disabled={!full}
          className="min-h-14 rounded-2xl bg-brand-500 text-lg font-extrabold text-neutral-950 transition hover:bg-brand-400 disabled:opacity-40"
        >
          {full ? "Lock in my team" : `Pick ${PERFECT_ROSTER - picks.length} more`}
        </button>
      )}
    </div>
  );
}
