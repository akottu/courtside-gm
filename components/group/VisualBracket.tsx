"use client";

import { useState } from "react";
import Link from "next/link";
import type { BracketSeries, GroupResults, GroupState } from "@/lib/groupDraft";

interface VisualBracketProps {
  results: GroupResults;
  state: GroupState;
  /** Current user's seat index, or -1 if spectating. */
  mySeat: number;
}

function roundLabel(totalRounds: number, roundIndex: number): string {
  const fromEnd = totalRounds - roundIndex;
  return fromEnd === 1 ? "Final" : fromEnd === 2 ? "Semifinals" : "Quarterfinals";
}

function TeamRow({
  userId,
  seed,
  name,
  score,
  won,
  isBye,
  isMe,
}: {
  userId: string;
  seed: number;
  name: string;
  score: number | null;
  won: boolean;
  isBye: boolean;
  isMe: boolean;
}) {
  return (
    <div
      className={`flex items-center gap-2 px-3 py-1.5 ${
        !isBye && won ? "bg-amber-500/10" : ""
      }`}
    >
      <span className="w-5 text-center font-mono text-[10px] font-bold text-neutral-600">
        {seed}
      </span>
      <Link
        href={`/profile/${userId}`}
        className={`min-w-0 flex-1 truncate text-sm font-semibold transition hover:text-amber-300 ${
          isMe
            ? "text-amber-300"
            : !isBye && won
              ? "text-white"
              : "text-neutral-500"
        }`}
      >
        {name}
      </Link>
      {score !== null && (
        <span
          className={`font-mono text-sm font-bold ${
            won ? "text-amber-400" : "text-neutral-600"
          }`}
        >
          {score}
        </span>
      )}
      {isBye && (
        <span className="text-[10px] italic text-neutral-600">bye</span>
      )}
    </div>
  );
}

function MatchupCard({
  series,
  state,
  results,
  mySeat,
}: {
  series: BracketSeries;
  state: GroupState;
  results: GroupResults;
  mySeat: number;
}) {
  const name = (seat: number) => state.seats[seat].name;
  const seed = (seat: number) => results.seeds.indexOf(seat) + 1;
  const isBye = series.b === null;
  const aWon = series.winner === series.a;
  const aScore = series.series ? series.series.userWins : null;
  const bScore = series.series ? series.series.cpuWins : null;
  const isMyMatch = series.a === mySeat || series.b === mySeat;

  return (
    <div
      className={`overflow-hidden rounded-lg border ${
        isMyMatch ? "border-amber-500/60" : "border-neutral-800"
      } bg-neutral-900/70`}
    >
      <TeamRow
        userId={state.seats[series.a].userId}
        seed={seed(series.a)}
        name={name(series.a)}
        score={aScore}
        won={!isBye && aWon}
        isBye={false}
        isMe={series.a === mySeat}
      />
      <div className="h-px bg-neutral-800" />
      {isBye ? (
        <div className="px-3 py-1.5">
          <span className="text-sm text-neutral-700">— bye —</span>
        </div>
      ) : (
        <TeamRow
          userId={state.seats[series.b!].userId}
          seed={seed(series.b!)}
          name={name(series.b!)}
          score={bScore}
          won={!aWon}
          isBye={false}
          isMe={series.b === mySeat}
        />
      )}
    </div>
  );
}

/* ─── Desktop Bracket (horizontal with connector lines via SVG) ─── */

function DesktopBracket({ results, state, mySeat }: VisualBracketProps) {
  const totalRounds = results.rounds.length;
  const CARD_H = 72;
  const GAP = 12;
  const COL_W = 220;
  const COL_GAP = 56;
  const LABEL_H = 24;

  // One consistent height for ALL columns, based on the first round
  const firstRoundCount = results.rounds[0].length;
  const totalH = firstRoundCount * (CARD_H + GAP) - GAP;

  // Pre-compute each matchup's vertical center (absolute, same coord system)
  const cardCenters: number[][] = results.rounds.map((round) => {
    const blockH = totalH / round.length;
    return round.map((_, mi) => mi * blockH + blockH / 2);
  });

  return (
    <div className="relative flex items-start gap-0" style={{ minHeight: totalH + LABEL_H }}>
      {results.rounds.map((round, ri) => {
        const blockH = totalH / round.length;

        return (
          <div key={ri} className="relative flex flex-col" style={{ width: COL_W, marginRight: ri < totalRounds - 1 ? COL_GAP : 0 }}>
            <p className="mb-2 text-center text-[10px] font-bold uppercase tracking-widest text-neutral-500">
              {roundLabel(totalRounds, ri)}
            </p>
            <div className="relative" style={{ height: totalH }}>
              {round.map((s, mi) => {
                const top = mi * blockH + (blockH - CARD_H) / 2;
                return (
                  <div key={mi} className="absolute left-0 right-0" style={{ top }}>
                    <MatchupCard series={s} state={state} results={results} mySeat={mySeat} />
                  </div>
                );
              })}
            </div>
            {/* SVG bezier connectors to next round */}
            {ri < totalRounds - 1 && (
              <svg
                className="pointer-events-none absolute top-0"
                style={{ left: COL_W, width: COL_GAP, height: totalH + LABEL_H }}
              >
                {results.rounds[ri + 1].map((_, ni) => {
                  // Centers of the two feeder matchups in this round
                  const cy0 = cardCenters[ri][ni * 2] + LABEL_H;
                  const cy1 = cardCenters[ri][ni * 2 + 1] + LABEL_H;
                  // Center of the destination matchup in the next round
                  const cyNext = cardCenters[ri + 1][ni] + LABEL_H;
                  const qx = COL_GAP * 0.35;

                  return (
                    <g key={ni} fill="none" stroke="#404040" strokeWidth={1.5}>
                      <path d={`M 0 ${cy0} C ${qx} ${cy0}, ${COL_GAP - qx} ${cyNext}, ${COL_GAP} ${cyNext}`} />
                      <path d={`M 0 ${cy1} C ${qx} ${cy1}, ${COL_GAP - qx} ${cyNext}, ${COL_GAP} ${cyNext}`} />
                    </g>
                  );
                })}
              </svg>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ─── Mobile Bracket (vertical stack with narrowing) ─── */

function MobileBracket({ results, state, mySeat }: VisualBracketProps) {
  const totalRounds = results.rounds.length;
  // Start on the final round so the result is immediately visible
  const [activeRound, setActiveRound] = useState(totalRounds - 1);
  const round = results.rounds[activeRound];

  return (
    <div className="flex flex-col gap-3">
      {/* Tab bar */}
      <div className="flex overflow-hidden rounded-xl border border-neutral-800 bg-neutral-900/60">
        {results.rounds.map((_, i) => {
          const label = roundLabel(totalRounds, i);
          const active = i === activeRound;
          return (
            <button
              key={i}
              onClick={() => setActiveRound(i)}
              className={`flex-1 py-2.5 text-center text-[11px] font-bold uppercase tracking-wider transition ${
                active
                  ? "bg-amber-500/15 text-amber-400 border-b-2 border-amber-500"
                  : "text-neutral-500 hover:text-neutral-300"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Matchups for the active round */}
      <div className="flex flex-col gap-2">
        {round.map((s, j) => (
          <MatchupCard
            key={j}
            series={s}
            state={state}
            results={results}
            mySeat={mySeat}
          />
        ))}
      </div>

      {/* Round navigation hint */}
      <div className="flex justify-center gap-1.5">
        {results.rounds.map((_, i) => (
          <button
            key={i}
            onClick={() => setActiveRound(i)}
            className={`h-1.5 rounded-full transition ${
              i === activeRound ? "w-6 bg-amber-500" : "w-1.5 bg-neutral-700"
            }`}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * Responsive bracket: horizontal with SVG connector lines on desktop (md+),
 * vertical stack with narrowing indentation on mobile.
 */
export default function VisualBracket(props: VisualBracketProps) {
  return (
    <>
      {/* Desktop: horizontal bracket */}
      <div className="hidden md:block overflow-x-auto">
        <DesktopBracket {...props} />
      </div>
      {/* Mobile: vertical stack */}
      <div className="md:hidden">
        <MobileBracket {...props} />
      </div>
    </>
  );
}
