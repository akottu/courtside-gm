"use client";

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
  // Each matchup card height ~ 72px, gap between matchups in a round ~ 8px
  const CARD_H = 72;
  const GAP = 12;
  const COL_W = 220;
  const COL_GAP = 48;

  return (
    <div className="relative flex items-start gap-0" style={{ minHeight: totalRounds > 2 ? 400 : 200 }}>
      {results.rounds.map((round, ri) => {
        // Vertical spacing doubles each round so matchups center between their feeders
        const matchCount = round.length;
        // How tall the full column of this round's matchups is, if we space them to center
        // between previous-round feeders
        const prevMatchCount = ri > 0 ? results.rounds[ri - 1].length : matchCount;
        const prevBlockH = CARD_H + GAP;
        const totalH = prevMatchCount * prevBlockH - GAP;
        // Each matchup in this round should be centered between its two feeder matchups
        const blockH = totalH / matchCount;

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
            {/* SVG connector lines to next round */}
            {ri < totalRounds - 1 && (
              <svg
                className="pointer-events-none absolute top-0"
                style={{ left: COL_W, width: COL_GAP, height: totalH + 24 /* +24 for label */ }}
              >
                {results.rounds[ri + 1].map((_, ni) => {
                  // This next-round matchup ni is fed by matchups ni*2 and ni*2+1
                  const nextBlockH = totalH / results.rounds[ri + 1].length;
                  const feederBlockH = blockH;

                  const feederTop0 = ni * 2 * feederBlockH + (feederBlockH - CARD_H) / 2;
                  const feederTop1 = (ni * 2 + 1) * feederBlockH + (feederBlockH - CARD_H) / 2;
                  const nextTop = ni * nextBlockH + (nextBlockH - CARD_H) / 2;

                  const y0 = feederTop0 + CARD_H / 2 + 24; // +24 for label offset
                  const y1 = feederTop1 + CARD_H / 2 + 24;
                  const yNext = nextTop + CARD_H / 2 + 24;
                  const midX = COL_GAP / 2;

                  return (
                    <g key={ni}>
                      {/* Horizontal from matchup a → middle */}
                      <line x1={0} y1={y0} x2={midX} y2={y0} stroke="#404040" strokeWidth={1.5} />
                      {/* Horizontal from matchup b → middle */}
                      <line x1={0} y1={y1} x2={midX} y2={y1} stroke="#404040" strokeWidth={1.5} />
                      {/* Vertical connecting the two */}
                      <line x1={midX} y1={y0} x2={midX} y2={y1} stroke="#404040" strokeWidth={1.5} />
                      {/* Horizontal from middle → next round matchup */}
                      <line x1={midX} y1={yNext} x2={COL_GAP} y2={yNext} stroke="#404040" strokeWidth={1.5} />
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

  return (
    <div className="flex flex-col gap-1">
      {results.rounds.map((round, i) => {
        const label = roundLabel(totalRounds, i);
        return (
          <div key={i}>
            <div className="flex items-center gap-2 mb-1" style={{ paddingLeft: i * 12 }}>
              {i > 0 && (
                <div className="flex flex-col items-center text-neutral-700">
                  <div className="h-3 w-px bg-neutral-700" />
                  <span className="text-[10px]">▼</span>
                </div>
              )}
              <p className="text-[10px] font-bold uppercase tracking-widest text-neutral-500">
                {label}
              </p>
            </div>
            <div
              className="flex flex-col gap-1.5 mb-3"
              style={{ paddingLeft: i * 12 }}
            >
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
          </div>
        );
      })}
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
