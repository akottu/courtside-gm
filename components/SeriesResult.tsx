"use client";

import { useState } from "react";
import BoxScore from "@/components/BoxScore";
import RecapBadge from "@/components/RecapBadge";
import { topScorer, type GameBox } from "@/lib/boxScore";
import type { SeriesResult as SeriesResultType } from "@/lib/simulation";
import { traitDef, type XEvent } from "@/lib/xfactor";

/** The parts of a series every mode's simulation produces. */
type SeriesLike = Pick<SeriesResultType, "userWins" | "cpuWins" | "winner" | "xfactor"> & {
  games: { game: number; userScore: number; cpuScore: number; userWin: boolean }[];
};
import type { RecapSource } from "@/lib/useSeriesRecap";

interface SeriesResultProps {
  series: SeriesLike;
  /** The recap paragraph. Leave it out to hide the recap box. */
  narrative?: string;
  /** Replaces the "YOU WIN THE SERIES 4-2!" banner text. */
  resultText?: string;
  /** Replaces the "Game N" label on each row (Blacktop's single game is "Final"). */
  gameLabel?: (game: number) => string;
  recapSource?: RecapSource;
  /** Who the other side is; "CPU" unless this is a head-to-head match. */
  opponent?: string;
  /** Name for the player's side on each game row ("Your Squad" by default). */
  userLabel?: string;
  /** True while the AI recap is loading. */
  recapLoading?: boolean;
  /** Call to request an AI-generated recap. */
  onRequestAIRecap?: () => void;
  /** One per game (lib/boxScore). Rows open to show them when given. */
  boxScores?: GameBox[];
}

const lastName = (name: string) => name.split(" ").slice(1).join(" ") || name;

/** X-Factor: the traits that fired in one game, yours then theirs. */
function XFactorLine({ events, opponent }: { events: XEvent[]; opponent: string }) {
  return (
    <div className="mt-1.5 flex flex-wrap gap-1">
      {events.map((e, k) => {
        const def = traitDef(e.trait);
        // Green when it helped you: your buffs, their nerfs.
        const good = (def?.kind === "buff") === (e.side === "user");
        return (
          <span
            key={k}
            title={def ? `${def.name}: ${def.text}` : undefined}
            className={`rounded-full border px-1.5 py-px text-[10px] font-semibold ${
              e.cancelled
                ? "border-neutral-700 text-neutral-500 line-through"
                : good
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  : "border-red-500/30 bg-red-500/10 text-red-300"
            }`}
          >
            {def?.emoji} {e.side === "cpu" ? `${opponent}: ` : ""}
            {lastName(e.player)} {def?.name} {e.cancelled ? "" : `(${e.effect})`}
          </span>
        );
      })}
    </div>
  );
}

export default function SeriesResult({ series, narrative, resultText, gameLabel, recapSource, opponent = "CPU", userLabel = "Your Squad", recapLoading, onRequestAIRecap, boxScores }: SeriesResultProps) {
  const userWonSeries = series.winner === "user";
  const oppLabel = opponent === "CPU" ? "CPU Squad" : opponent;
  const [openGame, setOpenGame] = useState<number | null>(null);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        {series.games.map((g, i) => {
          const box = boxScores?.find((b) => b.game === g.game);
          const open = box !== undefined && openGame === g.game;
          const uTop = box ? topScorer(box.user) : null;
          const cTop = box ? topScorer(box.cpu) : null;
          const row = (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="shrink-0 text-sm font-medium text-neutral-400">{gameLabel ? gameLabel(g.game) : `Game ${g.game}`}</span>
                <span className="min-w-0 flex-1 text-center font-mono text-[13px] text-white sm:text-sm">
                  <span className="whitespace-nowrap">
                    {userLabel} <strong className="text-base">{g.userScore}</strong>
                  </span>{" "}
                  —{" "}
                  <span className="whitespace-nowrap">
                    {oppLabel} <strong className="text-base">{g.cpuScore}</strong>
                  </span>
                </span>
                <span className={`shrink-0 text-lg font-bold ${g.userWin ? "text-emerald-400" : "text-red-500"}`}>
                  {g.userWin ? "✓" : "✗"}
                </span>
              </div>
              {series.xfactor?.[i] && series.xfactor[i].length > 0 && <XFactorLine events={series.xfactor[i]} opponent={oppLabel} />}
              {uTop && cTop && (
                <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-neutral-500">
                  <span className="min-w-0 truncate">
                    Top scorers: <span className="text-amber-300/90">{lastName(uTop.name)} {uTop.pts}</span>
                    {" · "}
                    <span className="text-neutral-300">{lastName(cTop.name)} {cTop.pts}</span>
                  </span>
                  <span className="shrink-0 font-semibold text-neutral-500">Box score {open ? "▴" : "▾"}</span>
                </div>
              )}
            </>
          );
          return (
            <div
              key={g.game}
              style={{ animationDelay: `${i * 90}ms` }}
              className={`animate-slide-in overflow-hidden rounded-xl border ${
                g.userWin ? "border-amber-500/40 bg-amber-500/5" : "border-neutral-800 bg-neutral-900/40"
              }`}
            >
              {box ? (
                <button
                  onClick={() => setOpenGame(open ? null : g.game)}
                  aria-expanded={open}
                  className="w-full px-4 py-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/50"
                >
                  {row}
                </button>
              ) : (
                <div className="px-4 py-3">{row}</div>
              )}
              {open && box && <BoxScore box={box} userLabel={userLabel} oppLabel={oppLabel} />}
            </div>
          );
        })}
      </div>

      <div
        className={`animate-pop rounded-2xl border-2 p-6 text-center ${
          userWonSeries ? "border-amber-400 bg-amber-500/10" : "border-neutral-700 bg-neutral-900"
        }`}
      >
        <p className="text-sm uppercase tracking-widest text-neutral-400">Final Result</p>
        <p className={`mt-1 text-3xl font-extrabold ${userWonSeries ? "text-amber-400" : "text-neutral-300"}`}>
          {resultText ??
            (userWonSeries
              ? `YOU WIN THE SERIES ${series.userWins}-${series.cpuWins}!`
              : `YOU LOSE THE SERIES ${series.userWins}-${series.cpuWins}`)}
        </p>
      </div>

      {narrative !== undefined && (
      <div className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5">
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <p className="text-xs font-bold uppercase tracking-widest text-amber-400">The Recap</p>
            {recapSource === "ai" && <RecapBadge source={recapSource} />}
          </div>
          {onRequestAIRecap && recapSource !== "ai" && (
            <button
              onClick={onRequestAIRecap}
              disabled={recapLoading}
              className="rounded-lg border border-neutral-700 bg-neutral-800 px-3 py-1 text-[11px] font-semibold text-neutral-400 transition hover:border-amber-500/50 hover:text-amber-300 disabled:opacity-50"
            >
              {recapLoading ? "Analyzing…" : "✨ AI Analysis"}
            </button>
          )}
        </div>
        <p className="text-sm leading-relaxed text-neutral-300">{narrative}</p>
      </div>
      )}
    </div>
  );
}
