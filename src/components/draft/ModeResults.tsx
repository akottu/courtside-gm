"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import ShopNudge from "@/components/shop/ShopNudge";
import { sideCourts, wornCourt } from "@/domain/progression/cosmetics";
import { seatTag, type SeatTagExtras } from "@/domain/draft/seatTag";
import { type PlayerNote } from "./NoteChip";
import { oneManNote } from "./oneManNote";
import { marketNote } from "./marketNote";
import { useRecapBusy } from "@/hooks/recapLock";
import Icon from "@/components/ui/Icon";
import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import DraftHighlights from "./DraftHighlights";
import DraftHistory from "./DraftHistory";
import { draftBoxScores } from "@/domain/simulation/draftBoxScores";
import SeriesResult from "@/components/results/SeriesResult";
import DraftReportCard from "@/components/results/DraftReportCard";
import WinChanceBar from "@/components/results/WinChanceBar";
import { oddsFromPowers } from "@/domain/simulation/goingIn";
import { PoolLabel } from "@/components/ui/TeamBadge";
import { rulesOf, type DraftState } from "@/domain/draft/draft";
import { designateStars } from "@/domain/modes/fullGm";
import { gmImpactNote } from "./gmImpactNote";
import type { SeriesResult as SimSeries } from "@/domain/simulation/simulation";
import type { RosterEntry, Side } from "@/domain/types";
import { lockerRoomSeatAdjustments } from "@/domain/modes/lockerRoom";
import FinalLineups, { powerLine, type LineupSide } from "./FinalLineups";
import { useMyStyle } from "@/hooks/AchievementsContext";
import { useSeriesRecap } from "@/hooks/useSeriesRecap";
import { type RecapSource } from "@/domain/recap/recapShared";
import type { GameOrigin } from "@/hooks/gameOrigin";
import { defaultOpponentFor, MODE_CATALOG, newGameHref, type Opponent } from "@/domain/modes/catalog";

export type { PlayerNote };

type SeriesLike = Pick<SimSeries, "userWins" | "cpuWins" | "winner"> & {
  games: { game: number; userScore: number; cpuScore: number; userWin: boolean }[];
};

interface ModeResultsProps {
  /** The finished draft (phase "done"). */
  draft: DraftState;
  series: SeriesLike;
  /** Heading over the games, e.g. "7-Game Series" or "Game to 21". */
  seriesTitle?: string;
  resultText?: string;
  gameLabel?: (game: number) => string;
  /** Final team strengths (after penalties and chemistry) from the mode's sim. */
  userStrength: number;
  cpuStrength: number;
  /**
   * The user's chance going in, shown as a bar under the powers: by default a best-of-7 at these powers
   * (oddsFromPowers); null for a mode whose games aren't one (Blacktop's game to 21, Full GM, X-Factor, Cinderella,
   * the Gauntlet: each passes null from its own page).
   */
  odds?: number | null;
  /**
   * The standard 7-game series result, for 5-man modes. Turns on the written
   * recap (and its AI analysis button), which only knows 5-man lineups.
   */
  recapSeries?: SimSeries;
  /** Overrides a slot's position label, e.g. to mark Full GM's star. */
  positionLabel?: (side: Side, slotIndex: number, fallback: string) => string;
  /** A chip after each player's name (Full GM's impact multiplier). */
  rowNote?: (side: Side, slotIndex: number) => PlayerNote | undefined;
  /** What only the page knows for the seat tags (Rescue Job's signed players, Survivor's retiring star). */
  tagExtras?: SeatTagExtras;
  /** Mode status shown above the lineups (Gauntlet tier progress…). */
  status?: ReactNode;
  /** Extra sections after the games (a Gauntlet run log…). */
  children?: ReactNode;
  /** The save indicator for this mode. */
  save?: ReactNode;
  /** The buttons at the bottom (Run it back, New pool, Home…). */
  actions: ReactNode;
  /** Who the lineups and games are against. */
  opponent?: string;
  /** Who the draft was against, if not the same (Playoff Run). */
  historyOpponent?: string;
  /** A recap that was already written (a saved game); shown instead of generating one. */
  savedRecap?: { text: string; source: RecapSource | null } | null;
  /** The user's squad heading; "Your Squad" unless viewing someone else's game. */
  userLabel?: string;
  /** The opponent's lineup heading; "<opponent> Squad" when left out. */
  opponentLabel?: string;
  /** The user's name in Draft History ("You" unless viewing someone else's game). */
  selfName?: string;
  /** Replaces the two-sided Draft History (Playoff Run's 8-GM table). */
  historyView?: ReactNode;
  /**
   * False when the opponent's roster was built rather than drafted (Playoff
   * Run): their rows show no bids.
   */
  opponentDrafted?: boolean;
  /** A player each side drafted who doesn't play (Package Deal's cut), shown under its lineup. */
  benched?: { user?: RosterEntry | null; cpu?: RosterEntry | null; label: string };
  /** The courts behind each lineup (premium cosmetics) and the user side's name for its center circle.
   *  Leave out for yours behind both lineups (the CPU plays on your court); head-to-head passes both. */
  courts?: { user?: string | null; opp?: string | null };
}

function baseRating(roster: (RosterEntry | null)[]): number {
  const players = roster.filter(Boolean) as RosterEntry[];
  return players.length ? players.reduce((s, e) => s + e.player.rating, 0) / players.length : 0;
}

/**
 * The results screen, laid out like the standard one (app/results): final
 * lineups with penalties and chemistry, the games and the final result, the
 * recap, draft history and highlights. Every alternative mode uses it.
 */
export default function ModeResults({
  draft,
  series,
  seriesTitle = "7-Game Series",
  resultText,
  gameLabel,
  userStrength,
  cpuStrength,
  odds,
  recapSeries,
  positionLabel,
  rowNote,
  status,
  children,
  save,
  actions,
  opponent = "CPU",
  historyOpponent,
  benched,
  opponentDrafted = true,
  savedRecap,
  userLabel = "Your Squad",
  opponentLabel,
  selfName = "You",
  historyView,
  courts,
  tagExtras,
}: ModeResultsProps) {
  const rules = rulesOf(draft);
  const myStyle = useMyStyle();
  const sides = sideCourts(courts, wornCourt(myStyle));
  const courtOf = (side: Side) => (side === "user" ? sides.user : sides.opp);
  const won = series.winner === "user";
  // Snake Draft and You Cut, I Choose have no money: no prices, no money highlights.
  const noMoney = !!draft.snake || !!draft.cut;

  // Full GM rosters always show each player's impact multiplier.
  const gmStars =
    rules.id === "full-gm" ? { user: designateStars(draft.userRoster), cpu: designateStars(draft.cpuRoster) } : null;
  // One-Man Show: the star counts ×2, the other four ×0.5 (src/domain/modes/oneManShow).
  const oneMan = draft.oneManShow
    ? (side: Side, i: number) => oneManNote(side === "user" ? draft.userRoster : draft.cpuRoster, i)
    : undefined;
  // Stock Market: how each player moved since he was bought.
  const market = draft.market ? (side: Side, i: number) => marketNote(draft, side, i) : undefined;
  const noteFor =
    rowNote ??
    oneMan ??
    market ??
    (gmStars ? (side: Side, i: number): PlayerNote => gmImpactNote(i, gmStars[side]) : undefined);

  useEffect(() => {
    if (savedRecap !== undefined) return;
    const sweep = won && series.cpuWins === 0 && series.games.length > 1;
    // A sound that fails to load is skipped: the result is still on screen.
    import("@/components/ui/sounds")
      .then((s) => (sweep ? s.playSweep() : won ? s.playSeriesWin() : s.playSeriesLoss()))
      .catch(() => {});
    // Once, when the result first shows; re-renders mustn't replay it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const recap = useSeriesRecap({
    category: recapSeries ? draft.category : null,
    userRoster: recapSeries ? draft.userRoster : null,
    cpuRoster: recapSeries ? draft.cpuRoster : null,
    series: recapSeries ?? null,
    strengths: { user: userStrength, cpu: cpuStrength },
  });

  const userPlayers = draft.userRoster.filter(Boolean) as RosterEntry[];
  const goingIn =
    odds === undefined ? oddsFromPowers(userStrength, cpuStrength, draft.userRoster, draft.cpuRoster) : odds;

  // Locker Room's bonuses, as lines on the players who earned them.
  const locker = draft.lockerRoom ? lockerRoomSeatAdjustments(draft) : null;
  // Each side's lineup on its court, one at a time (FinalLineups).
  const lineupSide = (side: Side): LineupSide => {
    const mine = side === "user";
    const roster = mine ? draft.userRoster : draft.cpuRoster;
    return {
      label: mine ? userLabel : (opponentLabel ?? `${opponent} Squad`),
      roster,
      court: courtOf(side),
      power: powerLine(baseRating(roster), mine ? userStrength : cpuStrength),
      priced: (mine || opponentDrafted) && !noMoney,
      benched: benched?.[side],
      extras: locker?.[side],
    };
  };

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[1040px] flex-col gap-8 px-4 py-6 sm:px-6 sm:py-8">
      <SeriesResult
        series={series}
        resultText={resultText}
        gameLabel={gameLabel}
        opponent={opponent}
        userLabel={userLabel}
        narrative={savedRecap ? savedRecap.text : recapSeries ? recap.text : undefined}
        recapSource={savedRecap ? (savedRecap.source ?? undefined) : recap.source}
        recapLoading={recap.loading}
        onRequestAIRecap={!savedRecap && recapSeries ? recap.fetchAI : undefined}
        boxScores={draftBoxScores(draft, series.games)}
        gamesTitle={
          rules.id === "blacktop" && series.games.length === 1
            ? "Game to 21"
            : seriesTitle === "7-Game Series"
              ? "The series"
              : seriesTitle
        }
        bannerExtra={
          <>
            <p className="flex flex-wrap items-center justify-center gap-x-1.5 text-[13px] text-neutral-300">
              <PoolLabel id={draft.category} /> · vs {opponent}
            </p>
            <p className="text-[15px] text-neutral-200">
              Power <strong className="font-power">{userStrength.toFixed(1)}</strong> vs{" "}
              <span className="font-power">{cpuStrength.toFixed(1)}</span>
            </p>
            {goingIn !== null && <WinChanceBar odds={goingIn} won={won} />}
          </>
        }
        afterBanner={status}
      />

      {/* The report card reads the bids: a mode without money (Snake Draft, You Cut, I Choose) has none. */}
      {!noMoney && (
        <DraftReportCard
          draft={draft}
          series={series}
          opponent={opponent}
          powers={{ user: userStrength, cpu: cpuStrength }}
        />
      )}

      <section aria-labelledby="lineups-h" className="flex flex-col gap-3">
        <Eyebrow as="h2" className="text-neutral-400" id="lineups-h">
          Final lineups
        </Eyebrow>
        <FinalLineups
          user={lineupSide("user")}
          cpu={lineupSide("cpu")}
          category={draft.category}
          slotLabel={(side, i) => (positionLabel ? positionLabel(side, i, rules.slotLabels[i]) : rules.slotLabels[i])}
          penalty={rules.penalty}
          noteFor={noteFor}
          tagFor={(side, i) => seatTag(draft, side, side === "user" ? draft.userRoster : draft.cpuRoster, i, tagExtras)}
          benchedLabel={benched?.label}
        />
      </section>

      {children}

      {/* Highlights are about money (best value, overpays): Snake Draft has none. */}
      {!noMoney && (
        <DraftHighlights
          roster={userPlayers}
          budget={draft.economyBudget ?? 25}
          winnerRoster={won ? undefined : (draft.cpuRoster.filter(Boolean) as RosterEntry[])}
          winnerName={opponent}
        />
      )}

      {/* You Cut, I Choose has no draft to list: the board was split, then a team taken. */}
      {historyView ??
        (draft.cut ? null : (
          <DraftHistory
            history={draft.history}
            opponent={historyOpponent ?? opponent}
            self={selfName}
            packages={draft.packages}
            picks={!!draft.snake}
          />
        ))}

      {save}

      <div className="flex w-full flex-col gap-2 border-t border-neutral-900 pt-5">{actions}</div>
    </main>
  );
}

/** The standard results-page buttons, for modes to compose. */
export function ResultButton({
  onClick,
  children,
  variant = "primary",
  disabled = false,
}: {
  onClick: () => void;
  children: ReactNode;
  variant?: "primary" | "secondary" | "quiet";
  disabled?: boolean;
}) {
  const cls =
    variant === "primary"
      ? "min-h-14 bg-brand-500 text-[17px] font-extrabold text-neutral-950 hover:bg-brand-400"
      : variant === "secondary"
        ? "min-h-14 border border-brand-700 font-bold text-brand-300 hover:border-brand-500"
        : "min-h-12 border border-neutral-700 text-sm font-semibold text-neutral-200 hover:border-neutral-500";
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`flex flex-1 items-center justify-center gap-2 rounded-[14px] px-4 transition active:scale-[0.98] disabled:opacity-50 ${cls}`}
    >
      {children}
    </button>
  );
}

/**
 * The buttons under every results screen, in one row: Run it back (the same
 * game again, when there is one), New game (with this mode and the same kind
 * of opponent picked) and Home.
 */
export function ResultActions({
  onRunItBack,
  origin,
  mode,
  vs,
  disabled = false,
}: {
  onRunItBack?: () => void;
  origin: GameOrigin;
  /** This game's mode, picked on New game. */
  mode?: string;
  /** Who New game opens on: Online for games from Online, otherwise the mode's usual opponent. */
  vs?: Opponent;
  disabled?: boolean;
}) {
  // Held while the game is saved and its coins and rating come in (src/hooks/recapLock).
  const busy = useRecapBusy();
  const off = disabled || busy;
  const router = useRouter();
  const go = (href: string) => () => router.push(href);
  const opponent = vs ?? (origin === "online" ? "online" : defaultOpponentFor(MODE_CATALOG.find((m) => m.id === mode)));
  const base =
    "flex min-h-14 items-center justify-center gap-2 rounded-[14px] px-2 text-sm font-bold leading-tight transition active:scale-[0.98] disabled:opacity-50 sm:text-[15px]";
  const outline = `${base} border border-neutral-700 text-neutral-100 hover:border-neutral-500`;
  return (
    <div className="flex flex-col gap-2.5">
      <div className={`grid gap-2.5 ${onRunItBack ? "grid-cols-[2fr_2fr_1fr]" : "grid-cols-[3fr_1fr]"}`}>
        {onRunItBack && (
          <button
            onClick={onRunItBack}
            disabled={off}
            className={`${base} bg-brand-500 font-extrabold text-neutral-950 hover:bg-brand-400`}
          >
            <Icon name="replay" /> Run it back
          </button>
        )}
        <button onClick={go(newGameHref(opponent, mode))} disabled={off} className={outline}>
          <Icon name="add" /> New game
        </button>
        <button onClick={go("/")} disabled={off} aria-label="Home" className={outline}>
          <Icon name="home" /> <span className="hidden sm:inline">Home</span>
        </button>
      </div>
      {/* Once the game's coins are in. */}
      {!busy && <ShopNudge />}
    </div>
  );
}
