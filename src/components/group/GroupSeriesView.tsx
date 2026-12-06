"use client";

import PlayerCard from "@/components/draft/PlayerCard";
import SeriesResult from "@/components/results/SeriesResult";
import { useSeriesRecap } from "@/hooks/useSeriesRecap";
import { chemistryBonuses } from "@/domain/draft/chemistry";
import type { BracketSeries, GroupState } from "@/domain/pvp/groupDraft";
import { flipSeries } from "@/domain/pvp/pvp";
import { draftBoxScores } from "@/domain/simulation/draftBoxScores";
import type { SeriesResult as SimSeries } from "@/domain/simulation/simulation";

const SLOTS = ["PG", "SG", "SF", "PF", "C"];

/**
 * One series of a group game, as a game's results screen shows it: the result,
 * every game with its box score, the recap (for your own series: it's told
 * from your side) and both lineups. From your side when you're in it.
 */
export default function GroupSeriesView({
  state,
  series,
  me,
  strengths,
}: {
  state: GroupState;
  series: BracketSeries;
  /** Your seat, or -1 watching. */
  me: number;
  /** Each seat's team score. */
  strengths: number[];
}) {
  const meIn = series.a === me || series.b === me;
  const left = meIn ? me : series.a;
  const right = left === series.a ? (series.b as number) : series.a;
  const shown: SimSeries | null = series.series
    ? left === series.a
      ? series.series
      : flipSeries(series.series)
    : null;
  const name = (seat: number) => (seat === me ? "You" : state.seats[seat].name);
  const leftRoster = state.seats[left].roster;
  const rightRoster = state.seats[right].roster;
  const recap = useSeriesRecap({
    category: meIn ? state.category : null,
    userRoster: meIn ? leftRoster : null,
    cpuRoster: meIn ? rightRoster : null,
    series: meIn ? shown : null,
    strengths: { user: strengths[left], cpu: strengths[right] },
  });
  if (!shown) return null;
  const hi = Math.max(shown.userWins, shown.cpuWins);
  const lo = Math.min(shown.userWins, shown.cpuWins);
  const winner = shown.winner === "user" ? left : right;

  const lineup = (seat: number) => {
    const roster = state.seats[seat].roster;
    const chem = chemistryBonuses(roster, state.category);
    return (
      <div className="min-w-0 rounded-[18px] border border-neutral-800 bg-surface p-3">
        <p
          className={`mb-2 flex items-baseline justify-between px-1 text-xs font-bold uppercase tracking-[0.16em] ${seat === me ? "text-brand-400" : "text-neutral-400"}`}
        >
          <span className="truncate">{seat === me ? "Your Squad" : `${state.seats[seat].name} Squad`}</span>
          <span className="font-mono text-sm normal-case tracking-normal text-neutral-300">
            {strengths[seat].toFixed(1)}
          </span>
        </p>
        <div className="flex flex-col gap-1.5">
          {roster.map((e, i) =>
            e ? (
              <PlayerCard
                key={i}
                player={e.player}
                showRating
                yourBid={e.paid}
                slotIndex={i}
                positionLabel={SLOTS[i]}
                chemistryBonus={chem[i] || undefined}
                size="row"
              />
            ) : null,
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <SeriesResult
        series={shown}
        resultText={
          winner === me
            ? `YOU WIN THE SERIES ${hi}-${lo}`
            : `${state.seats[winner].name.toUpperCase()} WINS ${hi}-${lo}`
        }
        userLabel={meIn ? "Your Squad" : name(left)}
        opponent={name(right)}
        narrative={meIn ? recap.text : undefined}
        recapSource={recap.source}
        recapLoading={recap.loading}
        onRequestAIRecap={meIn ? recap.fetchAI : undefined}
        boxScores={draftBoxScores({ userRoster: leftRoster, cpuRoster: rightRoster }, shown.games)}
        gamesTitle={`${name(left)} vs ${name(right)}`}
        bannerExtra={
          <p className="text-[15px] text-neutral-200">
            Team score <strong className="font-mono">{strengths[left].toFixed(1)}</strong> vs{" "}
            <span className="font-mono">{strengths[right].toFixed(1)}</span>
          </p>
        }
      />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {lineup(left)}
        {lineup(right)}
      </div>
    </div>
  );
}
