"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import Icon, { EmojiIcon, IconText } from "@/components/ui/Icon";
import { useEffect, useState } from "react";
import { trackDraftFinished } from "@/data/track";
import { splitRecap } from "@/domain/recap/recapShared";
import BoxScore from "@/components/draft/BoxScore";
import RecapBadge from "./RecapBadge";
import { topScorer, type GameBox } from "@/domain/simulation/boxScore";
import type { SeriesResult as SeriesResultType } from "@/domain/simulation/simulation";
import { traitDef, type XEvent } from "@/domain/modes/xfactor";

/** The parts of a series every mode's simulation produces. */
type SeriesLike = Pick<SeriesResultType, "userWins" | "cpuWins" | "winner" | "xfactor"> & {
  games: { game: number; userScore: number; cpuScore: number; userWin: boolean }[];
};
import type { RecapSource } from "@/domain/recap/recapShared";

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
  /** One per game (src/domain/simulation/boxScore). Rows open to show them when given. */
  boxScores?: GameBox[];
  /** Lines inside the result banner, under the headline (mode and pool, team scores, rating change). */
  bannerExtra?: React.ReactNode;
  /** Shown right under the banner (a mode's status, e.g. Gauntlet progress). */
  afterBanner?: React.ReactNode;
  /** The heading over the games ("The series", "Game to 21"). */
  gamesTitle?: string;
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
      <Eyebrow size="xs" className="mb-1 truncate text-neutral-500">
        {label}
      </Eyebrow>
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
                {def && <EmojiIcon emoji={def.emoji} className="shrink-0" />}
                <span className="min-w-0 truncate">
                  <span className="font-semibold text-neutral-200">{lastName(e.player)}</span>{" "}
                  <span className={`text-neutral-500 ${e.cancelled ? "line-through" : ""}`}>{def?.name}</span>
                </span>
                <span
                  className={`ml-auto shrink-0 text-right font-semibold ${e.cancelled ? "text-neutral-500" : good ? "text-emerald-400" : "text-red-400"}`}
                >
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
function XFactorGame({
  events,
  userLabel,
  oppLabel,
  flush = false,
}: {
  events: XEvent[];
  userLabel: string;
  oppLabel: string;
  flush?: boolean;
}) {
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
      <span className="font-semibold text-amber-300">
        <Icon name="star_shine" /> X-Factor this series
      </span>
      <span>
        <strong className="text-emerald-400">{good}</strong> helped you
      </span>
      <span>
        <strong className="text-red-400">{bad}</strong> hurt you
      </span>
    </p>
  );
}

/** The written recap: a short headline over the story. */
function Recap({
  text,
  source,
  loading,
  onRequestAI,
}: {
  text: string;
  source?: RecapSource;
  loading?: boolean;
  onRequestAI?: () => void;
}) {
  const { headline, body } = splitRecap(text);
  return (
    <section className="relative overflow-hidden rounded-[18px] border border-neutral-800 bg-surface">
      <div className="px-5 py-5 sm:px-7 sm:py-6">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Eyebrow className="text-neutral-400">Recap</Eyebrow>
            {source === "ai" && <RecapBadge source={source} />}
          </div>
          {onRequestAI && source !== "ai" && (
            <button
              onClick={onRequestAI}
              disabled={loading}
              className="shrink-0 rounded-full border border-neutral-700 px-3 py-1 text-2xs font-semibold text-neutral-400 transition hover:border-brand-500/50 hover:text-brand-300 disabled:opacity-60"
            >
              <IconText text={loading ? "Writing…" : "✨ Rewrite with AI"} />
            </button>
          )}
        </div>
        <div className={loading ? "animate-pulse opacity-60" : ""}>
          {headline && (
            <h3 className="font-recaphead text-[28px] font-bold uppercase leading-[1.05] tracking-[0.01em] text-brand-100 text-balance sm:text-[38px]">
              {headline}
            </h3>
          )}
          <p className={`${headline ? "mt-3" : ""} text-base leading-relaxed text-neutral-300`}>{body}</p>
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
  bannerExtra,
  afterBanner,
  gamesTitle,
}: SeriesResultProps) {
  const userWonSeries = series.winner === "user";
  const oppLabel = opponent === "CPU" ? "CPU Squad" : opponent;
  const [openGame, setOpenGame] = useState<number | null>(null);
  // A result showing ends the draft this browser started here (no-op for old results).
  useEffect(() => {
    trackDraftFinished({ won: userWonSeries });
    // Once per result shown: it counts a finished draft.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // One game (Blacktop): the result is the headline and the box score sits open under it.
  const single = series.games.length === 1;
  const singleBox = single ? boxScores?.find((b) => b.game === series.games[0].game) : undefined;
  const g0 = series.games[0];
  // A single game reads as its score ("YOU WIN 22-20!"), never a 1-0 series tally.
  const singleText =
    g0 && (userWonSeries ? `YOU WIN ${g0.userScore}-${g0.cpuScore}!` : `YOU LOSE ${g0.userScore}-${g0.cpuScore}`);
  const headline =
    single && (!resultText || /\b[01]-[01]\b/.test(resultText))
      ? singleText
      : (resultText ??
        (userWonSeries
          ? `YOU WIN THE SERIES ${series.userWins}-${series.cpuWins}!`
          : `YOU LOSE THE SERIES ${series.userWins}-${series.cpuWins}`));
  const banner = (
    <section
      className={`animate-pop flex flex-col items-center gap-2.5 rounded-3xl border p-6 text-center sm:p-7 ${
        userWonSeries ? "border-brand-700 bg-brand-tint" : "border-neutral-800 bg-surface"
      }`}
    >
      <h1
        className={`font-title text-[32px] font-black uppercase italic leading-tight sm:text-[44px] ${userWonSeries ? "text-brand-400" : "text-neutral-200"}`}
      >
        <IconText text={headline.replace(/!$/, "")} />
      </h1>
      {bannerExtra}
    </section>
  );
  return (
    <div className="flex flex-col gap-6">
      {banner}
      {afterBanner}
      {narrative !== undefined && (
        <Recap text={narrative} source={recapSource} loading={recapLoading} onRequestAI={onRequestAIRecap} />
      )}
      {gamesTitle && (
        <Eyebrow as="h2" className="-mb-3 text-neutral-400">
          {gamesTitle}
        </Eyebrow>
      )}
      {single && singleBox ? (
        <>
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
                    <span className="shrink-0 font-sans text-sm font-medium text-neutral-400">
                      {gameLabel ? gameLabel(g.game) : `Game ${g.game}`}
                    </span>
                    <span className="min-w-0 flex-1 text-center font-num text-[13px] text-white sm:text-sm">
                      <span className="whitespace-nowrap">
                        <span className="font-team">{userLabel}</span>{" "}
                        <strong className="font-num text-base">{g.userScore}</strong>
                      </span>{" "}
                      —{" "}
                      <span className="whitespace-nowrap">
                        <span className="font-team">{oppLabel}</span>{" "}
                        <strong className="font-num text-base">{g.cpuScore}</strong>
                      </span>
                    </span>
                    <span className={`shrink-0 text-lg font-bold ${g.userWin ? "text-emerald-400" : "text-red-500"}`}>
                      <Icon name={g.userWin ? "check" : "close"} />
                    </span>
                  </div>
                  {uTop && cTop && (
                    <div className="mt-1 flex items-center justify-between gap-2 text-2xs text-neutral-500">
                      <span className="min-w-0 truncate">
                        Top scorers:{" "}
                        <span className="text-brand-300/90">
                          {lastName(uTop.name)} {uTop.pts}
                        </span>
                        {" · "}
                        <span className="text-neutral-300">
                          {lastName(cTop.name)} {cTop.pts}
                        </span>
                      </span>
                      <span className="shrink-0 font-semibold text-neutral-500">
                        Box score <Icon name={open ? "keyboard_arrow_up" : "keyboard_arrow_down"} />
                      </span>
                    </div>
                  )}
                  {series.xfactor?.[i] && series.xfactor[i].length > 0 && (
                    <XFactorGame events={series.xfactor[i]} userLabel={userLabel} oppLabel={oppLabel} />
                  )}
                </>
              );
              return (
                <div
                  key={g.game}
                  style={{ animationDelay: `${i * 90}ms` }}
                  className={`animate-slide-in overflow-hidden rounded-xl border ${
                    g.userWin ? "border-brand-500/40 bg-brand-500/5" : "border-neutral-800 bg-neutral-900/40"
                  }`}
                >
                  {box ? (
                    <button
                      onClick={() => setOpenGame(open ? null : g.game)}
                      aria-expanded={open}
                      className="w-full px-4 py-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50"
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
        </>
      )}
    </div>
  );
}
