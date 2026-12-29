import PlayerCard from "@/components/draft/PlayerCard";
import { ROSTER_POSITIONS } from "@/domain/types";
import { lineupRowKey } from "./lineupRowKey";
import type { PerfectBreakdown } from "@/domain/modes/perfectTeam";

interface Props {
  title: string;
  breakdown: PerfectBreakdown;
  /** Highlight the card (the best team, after the reveal). */
  highlight?: boolean;
}

/**
 * One Perfect Team lineup, laid out like the results screen: each player in
 * his seat with his out-of-position penalty and chemistry bonus, then the sum
 * that makes the power.
 */
export default function PerfectLineup({ title, breakdown, highlight = false }: Props) {
  const { roster, strength, chemistry, score, bonuses, groups } = breakdown;
  return (
    <section
      aria-label={title}
      className={`flex min-w-0 flex-col gap-2 rounded-2xl border bg-surface p-3 ${
        highlight ? "border-violet-400/50" : "border-neutral-800"
      }`}
    >
      <div className="flex items-center justify-between gap-2 px-1">
        <h2 className="text-sm font-bold text-white">{title}</h2>
        <span className="flex gap-1 pr-1.5 font-tablehead text-4xs font-bold uppercase tracking-wider text-neutral-500 sm:gap-2.5">
          <span className="w-7 text-right sm:w-8">Rtg</span>
          <span className="w-6 text-right sm:w-7">Pos</span>
          <span className="w-7 text-right sm:w-8">Chem</span>
        </span>
      </div>
      <div className="flex flex-col gap-1.5">
        {roster.map((entry, i) =>
          entry ? (
            <PlayerCard
              key={lineupRowKey(entry, i)}
              player={entry.player}
              size="row"
              slotIndex={i}
              chemistryBonus={bonuses[i]}
            />
          ) : (
            <div
              key={lineupRowKey(null, i)}
              className="flex min-h-12 items-center gap-2 rounded-xl border-2 border-dashed border-neutral-800 px-2 text-xs text-neutral-500"
            >
              <span className="w-6 text-center font-badge text-3xs font-bold text-neutral-400">
                {ROSTER_POSITIONS[i]}
              </span>
              Open
            </div>
          ),
        )}
      </div>
      <p className="px-1 text-xs text-neutral-400">
        Ratings after position <span className="font-bold font-rating text-white">{strength.toFixed(1)}</span> +
        chemistry{" "}
        <span className={`font-bold font-num ${chemistry > 0 ? "text-emerald-400" : "text-neutral-500"}`}>
          {chemistry.toFixed(1)}
        </span>{" "}
        = <span className="font-black font-rating text-white">{score.toFixed(1)}</span>
      </p>
      {groups.length > 0 ? (
        <ul className="flex flex-col gap-0.5 px-1 text-xs text-emerald-400">
          {groups.map((g) => (
            <li key={g.team}>
              {g.team}: {g.names.join(" + ")}, +{g.bonus} each
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-1 text-xs text-neutral-500">No teammates, so no chemistry.</p>
      )}
    </section>
  );
}
