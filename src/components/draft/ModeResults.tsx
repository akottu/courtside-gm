"use client";

import ShopNudge from "@/components/shop/ShopNudge";
import { sideCourts, wornCourt } from "@/domain/progression/cosmetics";
import { type PlayerNote } from "./NoteChip";
import { oneManNote } from "./oneManNote";
import { marketNote } from "./marketNote";
import { useRecapBusy } from "@/hooks/recapLock";
import Icon from "@/components/ui/Icon";
import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import DraftHighlights from "./DraftHighlights";
import DraftHistory from "./DraftHistory";
import PlayerCard from "./PlayerCard";
import { draftBoxScores } from "@/domain/simulation/draftBoxScores";
import SeriesResult from "@/components/results/SeriesResult";
import { PoolLabel } from "@/components/ui/TeamBadge";
import { chemistryBonuses } from "@/domain/draft/chemistry";
import { rulesOf, type DraftState } from "@/domain/draft/draft";
import { designateStars, gmImpact } from "@/domain/modes/fullGm";
import type { SeriesResult as SimSeries } from "@/domain/simulation/simulation";
import type { RosterEntry, Side } from "@/domain/types";
import { ROSTER_SIZE } from "@/domain/types";
import CourtFloor, { courtInitials } from "@/components/ui/CourtFloor";
import { useMyStyle } from "@/hooks/AchievementsContext";
import { useAuth } from "@/hooks/AuthContext";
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
   * The standard 7-game series result, for 5-man modes. Turns on the written
   * recap (and its AI analysis button), which only knows 5-man lineups.
   */
  recapSeries?: SimSeries;
  /** Overrides a slot's position label, e.g. to mark Full GM's star. */
  positionLabel?: (side: Side, slotIndex: number, fallback: string) => string;
  /** A chip after each player's name (Full GM's impact multiplier). */
  rowNote?: (side: Side, slotIndex: number) => PlayerNote | undefined;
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
  courts?: { user?: string | null; opp?: string | null; userName?: string };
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
}: ModeResultsProps) {
  const rules = rulesOf(draft);
  const myStyle = useMyStyle();
  const { displayName } = useAuth();
  const sides = sideCourts(courts, wornCourt(myStyle));
  const courtOf = (side: Side) => (side === "user" ? sides.user : sides.opp);
  const courtName = (side: Side) => (side === "user" ? (courts?.userName ?? displayName) : opponent);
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
    (gmStars
      ? (side: Side, i: number): PlayerNote => {
          const { multiplier, role } = gmImpact(i, gmStars[side]);
          const text = `${role === "star" ? "⭐ " : role === "costar" ? "🌟 " : ""}×${+multiplier.toFixed(2)}`;
          return {
            text,
            tone: role === "star" ? "star" : role === "costar" ? "costar" : multiplier >= 0.6 ? "plain" : "dim",
          };
        }
      : undefined);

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

  const squad = (side: Side) => {
    const mine = side === "user";
    const roster = mine ? draft.userRoster : draft.cpuRoster;
    const chem = chemistryBonuses(roster, draft.category);
    const base = baseRating(roster);
    const final = mine ? userStrength : cpuStrength;
    // The first five on the court; the rest (Full GM's bench) on the bench under it.
    const rows = roster.map((entry, i) =>
      entry ? (
        <PlayerCard
          key={i}
          player={entry.player}
          showRating
          // Snake Draft has no money, so no prices.
          yourBid={(mine || opponentDrafted) && !noMoney ? entry.paid : undefined}
          opponentBid={(mine || opponentDrafted) && !noMoney ? entry.cpuBid : undefined}
          autoAssigned={entry.auto}
          youPassed={noMoney ? undefined : entry.userPassed}
          opponentPassed={noMoney ? undefined : entry.cpuPassed}
          slotIndex={i}
          positionLabel={positionLabel ? positionLabel(side, i, rules.slotLabels[i]) : rules.slotLabels[i]}
          penalty={rules.penalty(entry.player.positions, i)}
          chemistryBonus={chem[i] || undefined}
          note={noteFor?.(side, i)}
          size="row"
        />
      ) : null,
    );
    return (
      <CourtFloor
        court={courtOf(side)}
        initials={courtInitials(courtName(side))}
        frame="min-w-0 rounded-[18px] border border-neutral-800 bg-surface p-3 sm:p-4"
        bench={rows.length > ROSTER_SIZE ? rows.slice(ROSTER_SIZE) : undefined}
      >
        {/* One fixed height, so the side whose score changed ("70.2 → 71.6") is no taller than the other. */}
        <h3 className="mb-2.5 flex h-8 items-center justify-between gap-2 px-1 [.on-court_&]:h-10 [.on-court_&]:rounded-xl [.on-court_&]:px-3 [.on-court_&]:bg-neutral-950/60 [.on-court_&]:backdrop-blur-sm">
          <span
            className={`text-xs font-bold uppercase tracking-[0.16em] ${mine ? "text-brand-400" : "text-neutral-400"}`}
          >
            {mine ? userLabel : (opponentLabel ?? `${opponent} Squad`)}
          </span>
          <span className="font-mono text-sm text-neutral-400">
            {base.toFixed(1)}
            {final.toFixed(1) !== base.toFixed(1) && (
              <>
                {" "}
                <Icon name="arrow_forward" />{" "}
                <span className={`text-lg font-bold ${final > base ? "text-emerald-400" : "text-red-400"}`}>
                  {final.toFixed(1)}
                </span>
              </>
            )}
          </span>
        </h3>
        <div className="flex flex-col gap-1.5">
          {rows.slice(0, ROSTER_SIZE)}
          {benched?.[side] && (
            <div className="mt-1 opacity-60">
              <PlayerCard
                player={benched[side]!.player}
                showRating
                yourBid={mine || opponentDrafted ? benched[side]!.paid : undefined}
                positionLabel={benched.label}
                size="row"
              />
            </div>
          )}
        </div>
      </CourtFloor>
    );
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
              Power <strong className="font-mono">{userStrength.toFixed(1)}</strong> vs{" "}
              <span className="font-mono">{cpuStrength.toFixed(1)}</span>
            </p>
          </>
        }
        afterBanner={status}
      />

      <section aria-labelledby="lineups-h" className="flex flex-col gap-3">
        <h2 id="lineups-h" className="text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">
          Final lineups
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {squad("user")}
          {squad("cpu")}
        </div>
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
