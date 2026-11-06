"use client";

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
      className={`overflow-hidden rounded-xl border ${
        isMyMatch ? "border-amber-500/60" : "border-neutral-800"
      } bg-neutral-900/70`}
    >
      {/* Team A (higher seed) */}
      <div
        className={`flex items-center gap-2 px-3 py-2 ${
          !isBye && aWon
            ? "bg-amber-500/10"
            : ""
        }`}
      >
        <span className="w-5 text-center font-mono text-[10px] font-bold text-neutral-500">
          {seed(series.a)}
        </span>
        <span
          className={`min-w-0 flex-1 truncate text-sm font-semibold ${
            series.a === mySeat
              ? "text-amber-300"
              : !isBye && aWon
                ? "text-white"
                : "text-neutral-400"
          }`}
        >
          {name(series.a)}
        </span>
        {aScore !== null && (
          <span
            className={`font-mono text-sm font-bold ${
              aWon ? "text-amber-400" : "text-neutral-600"
            }`}
          >
            {aScore}
          </span>
        )}
        {isBye && (
          <span className="text-[10px] italic text-neutral-600">bye</span>
        )}
      </div>

      {/* Divider */}
      <div className="h-px bg-neutral-800" />

      {/* Team B (lower seed) */}
      {isBye ? (
        <div className="flex items-center gap-2 px-3 py-2">
          <span className="w-5" />
          <span className="text-sm text-neutral-700">—</span>
        </div>
      ) : (
        <div
          className={`flex items-center gap-2 px-3 py-2 ${
            !aWon ? "bg-amber-500/10" : ""
          }`}
        >
          <span className="w-5 text-center font-mono text-[10px] font-bold text-neutral-500">
            {seed(series.b!)}
          </span>
          <span
            className={`min-w-0 flex-1 truncate text-sm font-semibold ${
              series.b === mySeat
                ? "text-amber-300"
                : !aWon
                  ? "text-white"
                  : "text-neutral-400"
            }`}
          >
            {name(series.b!)}
          </span>
          <span
            className={`font-mono text-sm font-bold ${
              !aWon ? "text-amber-400" : "text-neutral-600"
            }`}
          >
            {bScore}
          </span>
        </div>
      )}
    </div>
  );
}

/**
 * Connector lines between rounds. Draws vertical + horizontal SVG
 * connectors so the bracket looks like a real tournament bracket.
 */
function RoundConnector({ matchCount }: { matchCount: number }) {
  // Each match is ~68px tall (py-2 x2 + text + divider), gap is 8px
  const matchHeight = 68;
  const gap = 8;
  const totalHeight = matchCount * matchHeight + (matchCount - 1) * gap;
  const pairHeight = matchHeight * 2 + gap;

  return (
    <div className="hidden md:flex items-center" style={{ height: totalHeight }}>
      <svg width="24" height={totalHeight} className="shrink-0 text-neutral-700">
        {Array.from({ length: Math.ceil(matchCount / 2) }).map((_, i) => {
          const topMatch = i * 2;
          const topCenter = topMatch * (matchHeight + gap) + matchHeight / 2;
          const botCenter = topCenter + pairHeight;
          const midY = (topCenter + botCenter) / 2;
          return (
            <g key={i} stroke="currentColor" strokeWidth="1.5" fill="none">
              {/* Right arms from each match */}
              <line x1="0" y1={topCenter} x2="8" y2={topCenter} />
              {topMatch + 1 < matchCount && (
                <line x1="0" y1={botCenter} x2="8" y2={botCenter} />
              )}
              {/* Vertical connector */}
              {topMatch + 1 < matchCount && (
                <line x1="8" y1={topCenter} x2="8" y2={botCenter} />
              )}
              {/* Horizontal to next round */}
              <line x1="8" y1={midY} x2="24" y2={midY} />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function VisualBracket({ results, state, mySeat }: VisualBracketProps) {
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-center md:gap-0">
      {results.rounds.map((round, i) => (
        <div key={i} className="flex items-center">
          {/* Connector lines between rounds (desktop only) */}
          {i > 0 && <RoundConnector matchCount={results.rounds[i - 1].length} />}

          <div className="flex flex-col gap-2 md:min-w-[200px]">
            <p className="text-center text-[10px] font-bold uppercase tracking-widest text-neutral-500">
              {roundLabel(results.rounds.length, i)}
            </p>
            {/* Space matches to align with their bracket position */}
            <div
              className="flex flex-col justify-around gap-2"
              style={{
                minHeight:
                  i === 0
                    ? undefined
                    : `${results.rounds[0].length * 68 + (results.rounds[0].length - 1) * 8}px`,
              }}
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
        </div>
      ))}
    </div>
  );
}
