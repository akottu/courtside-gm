"use client";

import { playerLine } from "@/domain/types";
import { useMemo, useState } from "react";
import Icon from "@/components/ui/Icon";
import { tierText } from "@/components/ui/tierStyle";
import PerfectLineup from "./PerfectLineup";
import {
  bestTeam,
  costOf,
  PERFECT_BUDGET,
  PERFECT_ROSTER,
  perfectBreakdown,
  percentOfPerfect,
  type PerfectBreakdown,
  type PricedPlayer,
} from "@/domain/modes/perfectTeam";

interface Props {
  priced: PricedPlayer[];
  category: string;
  /** Called once with the result when the team is locked in. */
  onLockIn?: (result: { score: number; best: number; percent: number; picks: number[] }) => void;
  /** A line under the result (the rating change, for a rated puzzle). */
  ratingNote?: React.ReactNode;
  /** Buttons for after the reveal (another puzzle, another pool). */
  actions?: React.ReactNode;
  /** Shown under the result once the team is locked in: the day's and all-time standings. */
  standings?: React.ReactNode;
  /** A team already locked in (today's try, from this browser or the account): opens on its recap. */
  restored?: number[];
}

/**
 * The Perfect Team puzzle: tap players to add or drop them, five within the
 * budget, then lock in to see the best team the money could have bought.
 */
export default function PerfectTeamBoard({
  priced,
  category,
  onLockIn,
  ratingNote,
  actions,
  standings,
  restored,
}: Props) {
  const [picked, setPicked] = useState<number[]>(restored ?? []);
  const [locked, setLocked] = useState(!!restored);
  const picks = priced.filter((p) => picked.includes(p.player.id));
  const spent = costOf(picks);
  const left = PERFECT_BUDGET - spent;
  const full = picks.length === PERFECT_ROSTER;
  const mine = perfectBreakdown(picks, category);
  const score = full ? mine.score : null;
  const best = useMemo(() => (locked ? bestTeam(priced, category) : null), [locked, priced, category]);
  const percent = best && score !== null ? percentOfPerfect(score, best.score) : null;
  // Any team that matches the top score is perfect, not only the one we show.
  const perfect = best !== null && score !== null && score >= best.score - 1e-9;

  function toggle(id: number) {
    if (locked) return;
    setPicked((now) => (now.includes(id) ? now.filter((x) => x !== id) : [...now, id]));
  }

  function lockIn() {
    if (!full || score === null) return;
    setLocked(true);
    const b = bestTeam(priced, category);
    onLockIn?.({ score, best: b.score, percent: percentOfPerfect(score, b.score), picks: picked });
  }

  const bestBreakdown = best ? perfectBreakdown(best.picks, category) : null;
  const bestIds = new Set(best?.picks.map((p) => p.player.id) ?? []);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-800 bg-surface px-4 py-3">
        <p className="text-sm text-neutral-300">
          <span className="font-money font-bold text-white">
            ${left} of ${PERFECT_BUDGET} left
          </span>{" "}
          · {picks.length} of {PERFECT_ROSTER} picked
        </p>
        <p className="text-sm text-neutral-300">
          Power{" "}
          <span className="text-lg font-black font-rating text-white">{score === null ? "—" : score.toFixed(1)}</span>
        </p>
      </div>

      {locked && best && percent !== null && score !== null && (
        <div className="flex flex-col gap-2 rounded-2xl border border-violet-400/40 bg-violet-400/5 px-5 py-4 text-center">
          <p className="text-3xl font-title font-black text-white">
            {perfect ? "Perfect team!" : `${(best.score - score).toFixed(1)} short of perfect`}
          </p>
          <p className="text-sm text-neutral-300">
            {perfect
              ? `You built ${score.toFixed(1)}, the best $${PERFECT_BUDGET} can buy. ${
                  best.ties > 1
                    ? `${best.ties} different teams score that, and yours is one of them.`
                    : "Only one team scores that, and you found it."
                }`
              : `You built ${score.toFixed(1)}. The best $${PERFECT_BUDGET} can buy is ${best.score.toFixed(1)} (you got ${percent}% of it).`}
          </p>
          {bestBreakdown && !perfect && (
            <>
              <p className="text-sm text-neutral-400">{gapReason(mine, bestBreakdown)}</p>
              <p className="text-sm text-neutral-400">
                {best.ties > 1
                  ? `${best.ties} different teams score ${best.score.toFixed(1)}. One of them is starred below; any of them counts as perfect.`
                  : `Only one team scores ${best.score.toFixed(1)}: it's starred below.`}
              </p>
            </>
          )}
          {ratingNote}
          {actions && <div className="mt-2">{actions}</div>}
        </div>
      )}
      {locked && standings}

      <div className={`grid gap-3 ${bestBreakdown && !perfect ? "lg:grid-cols-2" : ""}`}>
        <PerfectLineup title="Your five" breakdown={mine} />
        {bestBreakdown && !perfect && best && (
          <PerfectLineup
            title={best.ties > 1 ? "One perfect team" : "The perfect team"}
            breakdown={bestBreakdown}
            highlight
          />
        )}
      </div>

      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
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
                  on ? "border-violet-400 bg-violet-400/10" : "border-neutral-800 bg-surface hover:border-neutral-600"
                } disabled:cursor-not-allowed ${blocked ? "opacity-40" : ""}`}
              >
                <span
                  className={`w-9 text-center font-rating text-xl font-black ${rating.className}`}
                  style={rating.style}
                >
                  {player.rating}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="flex items-center gap-1 truncate font-bold text-white">
                    {player.name}
                    {locked && bestIds.has(player.id) && <Icon name="star" className="text-violet-300" />}
                  </span>
                  <span className="truncate text-xs text-neutral-400">{playerLine(player)}</span>
                </span>
                <span className="text-lg font-black font-money text-brand-300">${price}</span>
              </button>
            </li>
          );
        })}
      </ul>

      {!locked && (
        <button
          onClick={lockIn}
          disabled={!full}
          className="min-h-14 rounded-2xl bg-violet-400 text-lg font-extrabold text-violet-950 transition hover:bg-violet-300 disabled:opacity-40"
        >
          {full ? "Lock in my team" : `Pick ${PERFECT_ROSTER - picks.length} more`}
        </button>
      )}
    </div>
  );
}

/** Where the gap came from: the ratings after position penalties, chemistry, or both. */
function gapReason(mine: PerfectBreakdown, best: PerfectBreakdown): string {
  const sameRatings = Math.abs(best.strength - mine.strength) < 0.05;
  const sameChem = Math.abs(best.chemistry - mine.chemistry) < 0.05;
  const pairs = best.groups.map((g) => `${g.names.join(" + ")} (${g.team})`).join(" and ");
  if (sameRatings && !sameChem)
    return `Same ratings after positions, ${mine.strength.toFixed(1)} each, so it's all chemistry: ${pairs} are teammates, worth +${best.chemistry.toFixed(1)}.`;
  if (sameChem && !sameRatings)
    return `Same chemistry. The perfect team's ratings after positions are ${(best.strength - mine.strength).toFixed(1)} higher.`;
  return `Ratings after positions: ${mine.strength.toFixed(1)} vs ${best.strength.toFixed(1)}. Chemistry: +${mine.chemistry.toFixed(1)} vs +${best.chemistry.toFixed(1)}.`;
}
