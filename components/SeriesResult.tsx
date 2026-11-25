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

/** Green when it helped you (your buffs, their nerfs); grey when it was cancelled. */
const helpedUser = (e: XEvent) => (traitDef(e.trait)?.kind === "buff") === (e.side === "user");
/** "-6" → "−6". */
const effectText = (e: XEvent) => e.effect.replace(/(^|\s)-(?=\d)/g, "$1−");

/** One side's traits that fired in a game. */
function XFactorSide({ label, events }: { label: string; events: XEvent[] }) {
  return (
    // On phones the sides stack, so an empty one is left out.
    <div className={`min-w-0 ${events.length === 0 ? "hidden sm:block" : ""}`}>
      <p className="mb-1 truncate text-[10px] font-bold uppercase tracking-wider text-neutral-500">{label}</p>
      {events.length === 0 ? (
        <p className="text-[12px] text-neutral-600">Nothing fired</p>
      ) : (
        <div className="flex flex-col gap-0.5">
          {events.map((e, k) => {
            const def = traitDef(e.trait);
            const good = helpedUser(e);
            return (
              <div
                key={k}
                title={def ? `${def.name}: ${def.text}${e.by ? ` (cancelled by ${e.by})` : ""}` : undefined}
                className={`flex items-baseline gap-1.5 text-[12px] leading-snug ${e.cancelled ? "opacity-50" : ""}`}
              >
                <span className="shrink-0">{def?.emoji}</span>
                <span className="min-w-0 truncate">
                  <span className="font-semibold text-neutral-200">{lastName(e.player)}</span>{" "}
                  <span className={`text-neutral-500 ${e.cancelled ? "line-through" : ""}`}>{def?.name}</span>
                </span>
                <span className={`ml-auto shrink-0 text-right font-semibold ${e.cancelled ? "text-neutral-500" : good ? "text-emerald-400" : "text-red-400"}`}>
                  {e.cancelled ? "cancelled" : effectText(e)}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** X-Factor: the traits that fired in one game, yours beside theirs. */
function XFactorGame({ events, userLabel, oppLabel, flush = false }: { events: XEvent[]; userLabel: string; oppLabel: string; flush?: boolean }) {
  return (
    <div className={`grid gap-x-6 gap-y-2 sm:grid-cols-2 ${flush ? "" : "mt-2.5 border-t border-white/5 pt-2.5"}`}>
      <XFactorSide label={userLabel} events={events.filter((e) => e.side === "user")} />
      <XFactorSide label={oppLabel} events={events.filter((e) => e.side === "cpu")} />
    </div>
  );
}

/** One line over the games: how the traits broke across the series. */
function XFactorSummary({ games }: { games: XEvent[][] }) {
  const all = games.flat().filter((e) => !e.cancelled);
  const good = all.filter(helpedUser).length;
  const bad = all.length - good;
  return (
    <p className="mb-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[12px] text-neutral-400">
      <span className="font-semibold text-violet-300">✨ X-Factor this series</span>
      <span>
        <strong className="text-emerald-400">{good}</strong> helped you
      </span>
      <span>
        <strong className="text-red-400">{bad}</strong> hurt you
      </span>
    </p>
  );
}

/**
 * Splits a recap into its first sentence (the lede) and the rest. Won't split
 * inside initials ("P.J. Tucker") or after Jr./Sr.
 */
function splitLede(text: string): [string, string] {
  const t = text.trim();
  const m = /^(.+?(?<![A-Z]|\bJr|\bSr|\bSt)[.!?])\s+(?=["A-Z0-9])/.exec(t);
  return m ? [m[1], t.slice(m[0].length)] : [t, ""];
}

/** The written recap: the first sentence as a headline-sized lede, the rest as the story. */
function Recap({ text, source, loading, onRequestAI }: { text: string; source?: RecapSource; loading?: boolean; onRequestAI?: () => void }) {
  const [lede, rest] = splitLede(text);
  return (
    <section className="relative overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-900/60">
      <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-amber-400 to-amber-600/30" />
      <div className="px-5 py-5 sm:px-7 sm:py-6">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-amber-400">The Recap</p>
            {source === "ai" && <RecapBadge source={source} />}
          </div>
          {onRequestAI && source !== "ai" && (
            <button
              onClick={onRequestAI}
              disabled={loading}
              className="shrink-0 rounded-full border border-neutral-700 px-3 py-1 text-[11px] font-semibold text-neutral-400 transition hover:border-amber-500/50 hover:text-amber-300 disabled:opacity-60"
            >
              {loading ? "Writing…" : "✨ Rewrite with AI"}
            </button>
          )}
        </div>
        <div className={loading ? "animate-pulse opacity-60" : ""}>
          <p className="font-recap text-xl font-semibold leading-snug tracking-[-0.01em] text-white [font-optical-sizing:auto] sm:text-2xl">{lede}</p>
          {rest && <p className="mt-3 text-[15px] leading-relaxed text-neutral-400">{rest}</p>}
        </div>
      </div>
    </section>
  );
}

export default function SeriesResult({
  series,
  narrative,
  resultText,
  gameLabel,
  recapSource,
  opponent = "CPU",
  userLabel = "Your Squad",
  recapLoading,
  onRequestAIRecap,
  boxScores,
}: SeriesResultProps) {
  const userWonSeries = series.winner === "user";
  const oppLabel = opponent === "CPU" ? "CPU Squad" : opponent;
  const [openGame, setOpenGame] = useState<number | null>(null);
  // One game (Blacktop): the result is the headline and the box score sits open under it.
  const single = series.games.length === 1;
  const singleBox = single ? boxScores?.find((b) => b.game === series.games[0].game) : undefined;
  const g0 = series.games[0];
  // A single game reads as its score ("YOU WIN 22-20!"), never a 1-0 series tally.
  const singleText = g0 && (userWonSeries ? `YOU WIN ${g0.userScore}-${g0.cpuScore}!` : `YOU LOSE ${g0.userScore}-${g0.cpuScore}`);
  const headline =
    single && (!resultText || /\b[01]-[01]\b/.test(resultText))
      ? singleText
      : (resultText ??
        (userWonSeries ? `YOU WIN THE SERIES ${series.userWins}-${series.cpuWins}!` : `YOU LOSE THE SERIES ${series.userWins}-${series.cpuWins}`));
  const banner = (
    <div
      className={`animate-pop rounded-2xl border-2 p-6 text-center ${userWonSeries ? "border-amber-400 bg-amber-500/10" : "border-neutral-700 bg-neutral-900"}`}
    >
      <p className="text-sm uppercase tracking-widest text-neutral-400">Final Result</p>
      <p className={`mt-1 text-3xl font-extrabold ${userWonSeries ? "text-amber-400" : "text-neutral-300"}`}>{headline}</p>
    </div>
  );

  return (
    <div className="flex flex-col gap-6">
      {single && singleBox ? (
        <>
          {banner}
          <div className="animate-slide-in overflow-hidden rounded-xl border border-neutral-800 bg-neutral-900/40">
            {series.xfactor?.[0] && series.xfactor[0].length > 0 && (
              <div className="border-b border-neutral-800 px-4 py-3">
                <XFactorGame events={series.xfactor[0]} userLabel={userLabel} oppLabel={oppLabel} flush />
              </div>
            )}
            <div className="pt-3">
              <BoxScore box={singleBox} userLabel={userLabel} oppLabel={oppLabel} />
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="flex flex-col gap-2">
            {series.xfactor && series.xfactor.some((g) => g.length > 0) && <XFactorSummary games={series.xfactor} />}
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
                    <span className={`shrink-0 text-lg font-bold ${g.userWin ? "text-emerald-400" : "text-red-500"}`}>{g.userWin ? "✓" : "✗"}</span>
                  </div>
                  {uTop && cTop && (
                    <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-neutral-500">
                      <span className="min-w-0 truncate">
                        Top scorers:{" "}
                        <span className="text-amber-300/90">
                          {lastName(uTop.name)} {uTop.pts}
                        </span>
                        {" · "}
                        <span className="text-neutral-300">
                          {lastName(cTop.name)} {cTop.pts}
                        </span>
                      </span>
                      <span className="shrink-0 font-semibold text-neutral-500">Box score {open ? "▴" : "▾"}</span>
                    </div>
                  )}
                  {series.xfactor?.[i] && series.xfactor[i].length > 0 && <XFactorGame events={series.xfactor[i]} userLabel={userLabel} oppLabel={oppLabel} />}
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

          {banner}
        </>
      )}

      {narrative !== undefined && <Recap text={narrative} source={recapSource} loading={recapLoading} onRequestAI={onRequestAIRecap} />}
    </div>
  );
}
