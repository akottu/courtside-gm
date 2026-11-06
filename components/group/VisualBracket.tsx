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

/**
 * Mobile-first bracket. On phone: rounds stack vertically with a round
 * label and indentation increasing per round so the bracket narrows
 * visually toward the champion. On desktop: horizontal layout with
 * connector lines.
 */
export default function VisualBracket({ results, state, mySeat }: VisualBracketProps) {
  const totalRounds = results.rounds.length;

  return (
    <div className="flex flex-col gap-1">
      {results.rounds.map((round, i) => {
        const label = roundLabel(totalRounds, i);
        // Indent more for later rounds on mobile to show bracket narrowing
        const indent = i * 16;
        return (
          <div key={i}>
            <p
              className="mb-1 text-[10px] font-bold uppercase tracking-widest text-neutral-500"
              style={{ paddingLeft: indent }}
            >
              {i > 0 && <span className="mr-1 text-neutral-700">↳</span>}
              {label}
            </p>
            <div
              className="flex flex-col gap-1.5 mb-3"
              style={{ paddingLeft: indent }}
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
