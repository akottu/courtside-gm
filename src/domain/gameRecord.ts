import { chemistryBoost } from "@/domain/draft/chemistry";
import type { HistoryEntry } from "@/domain/draft/draft";
import { effectiveRating } from "@/domain/draft/positionPenalty";
import type { SeriesResult } from "@/domain/simulation/simulation";
import { teamStrength } from "@/domain/simulation/simulation";
import { ROSTER_POSITIONS } from "./types";
import type { CategoryId, Roster } from "./types";

import type { RecapSource } from "@/domain/recap/recapShared";

// The jsonb shapes stored in public.games. These are snake_case to match the
// SQL columns, and intentionally self-contained: a saved game must stay
// readable even if src/content/players.json later changes a rating or drops a
// player, so nothing here is a foreign key into the live player pool.

export interface SavedRosterSlot {
  player_id: number;
  name: string;
  rating: number;
  position_assigned: string;
  bid_amount: number;
  effective_rating: number;
  // Carried so a saved lineup can draw its team-colored silhouettes without
  // looking the player back up — rows saved before these existed render in
  // the neutral default instead.
  team: string | null;
  number: number | null;
  /** His season version ("2009"); absent for players without one and on games saved before seasons. */
  season?: number;
  /** His positions that season (games saved before seasons have none: the rebuild uses today's). */
  positions?: string[];
  /** He wore "00" (number is 0). */
  double_zero?: boolean;
}

export interface SavedDraftRound {
  round: number;
  player_id: number;
  player_name: string;
  user_bid: number;
  cpu_bid: number;
  user_passed: boolean;
  cpu_passed: boolean;
  winner: "user" | "cpu" | null;
  amount_paid: number;
  tie: boolean;
  coin_flip: boolean;
  auto_awarded: boolean;
}

export interface SavedSeriesGame {
  game: number;
  user_score: number;
  cpu_score: number;
  user_win: boolean;
  user_home_court: boolean;
}

/** A row of public.games as it comes back from PostgREST. */
export interface GameRecord {
  id: string;
  user_id: string;
  category: CategoryId | string;
  user_roster: SavedRosterSlot[];
  cpu_roster: SavedRosterSlot[];
  user_avg_rating: number;
  cpu_avg_rating: number;
  /** Post-chemistry power used in the actual simulation. Null on older rows. */
  user_final_rating?: number | null;
  cpu_final_rating?: number | null;
  series_result: string;
  user_won: boolean;
  draft_history: SavedDraftRound[];
  series_log: SavedSeriesGame[];
  recap_text: string | null;
  // Which recap is stored above: the AI-written one, or the local template.
  // Null on rows written before this column existed.
  recap_source: RecapSource | null;
  /**
   * The weekly challenge this run was played in ("2026-W45"), or null for a
   * normal game. Every try is kept; each player's best try is what ranks.
   */
  challenge_week?: string | null;
  /** 'cpu', 'pvp_async' or 'pvp_live'. Absent on rows from before modes. */
  mode?: string;
  /** For head-to-head games: who the opponent was. */
  opponent_name?: string | null;
  /**
   * For head-to-head games: the match's mode ("standard", "blacktop"…; null on old rows no match was found for).
   * For group games (mode "group"): the group's ("playoff-run", "group-gauntlet"…). Null on others.
   */
  match_mode?: string | null;
  /** Group games (mode "group"): the group, and which of its series this row is (src/domain/pvp/groupGames). */
  group_match_id?: string | null;
  group_series?: string | null;
  /** A game against the CPU resigned during the draft: a loss with what was drafted (src/domain/modes/resign). */
  resigned?: boolean;
  /** Rated CPU games: the CPU level played, and what the game did to your rating (src/server/cpuRating). */
  cpu_tier?: string | null;
  rating_change?: number | null;
  played_at: string;
}

/** The same row minus the columns the database fills in itself. */
export type NewGameRecord = Omit<GameRecord, "id" | "played_at">;

export function serializeRoster(roster: Roster): SavedRosterSlot[] {
  return roster.flatMap((entry, slotIndex) =>
    entry
      ? [
          {
            player_id: entry.player.id,
            name: entry.player.name,
            rating: entry.player.rating,
            position_assigned: ROSTER_POSITIONS[slotIndex],
            bid_amount: entry.paid,
            effective_rating: effectiveRating(entry.player.rating, entry.player.positions, slotIndex),
            team: entry.player.teams[0] ?? null,
            number: entry.player.number ?? null,
            ...(entry.player.season ? { season: entry.player.season, positions: entry.player.positions } : {}),
            ...(entry.player.doubleZero ? { double_zero: true } : {}),
          },
        ]
      : [],
  );
}

export function serializeDraftHistory(history: HistoryEntry[]): SavedDraftRound[] {
  return history.map((entry) => ({
    round: entry.round,
    player_id: entry.player.id,
    player_name: entry.player.name,
    user_bid: entry.userBid,
    cpu_bid: entry.cpuBid,
    user_passed: entry.userPassed,
    cpu_passed: entry.cpuPassed,
    winner: entry.winner,
    amount_paid: entry.amountPaid,
    tie: entry.tie,
    coin_flip: entry.coinFlip,
    auto_awarded: entry.autoAwarded,
  }));
}

/**
 * A saved game's result as shown, winner first: the series ("4-2"), or for a
 * one-game mode (Blacktop) that game's score ("21-14") rather than "1-0".
 */
export function shownResult(game: Pick<GameRecord, "series_result" | "series_log">): string {
  const log = game.series_log ?? [];
  if (log.length !== 1) return game.series_result;
  const { user_score, cpu_score } = log[0];
  return `${Math.max(user_score, cpu_score)}-${Math.min(user_score, cpu_score)}`;
}

export function serializeSeriesLog(series: SeriesResult): SavedSeriesGame[] {
  return series.games.map((g) => ({
    game: g.game,
    user_score: g.userScore,
    cpu_score: g.cpuScore,
    user_win: g.userWin,
    user_home_court: g.userHomeCourt,
  }));
}

/** Series score written winner-first, e.g. "4-2" whoever took it. */
export function formatSeriesResult(series: SeriesResult): string {
  const hi = Math.max(series.userWins, series.cpuWins);
  const lo = Math.min(series.userWins, series.cpuWins);
  return `${hi}-${lo}`;
}

export function buildGameRecord(params: {
  userId: string;
  category: CategoryId | string;
  userRoster: Roster;
  cpuRoster: Roster;
  history: HistoryEntry[];
  series: SeriesResult;
  recapText: string;
  recapSource: RecapSource;
  challengeWeek?: string | null;
}): NewGameRecord {
  const { userId, category, userRoster, cpuRoster, history, series, recapText, recapSource, challengeWeek } = params;
  return {
    // Left off entirely for normal games, so they save even on a database
    // that hasn't added the challenge column yet.
    ...(challengeWeek ? { challenge_week: challengeWeek } : {}),
    user_id: userId,
    category,
    user_roster: serializeRoster(userRoster),
    cpu_roster: serializeRoster(cpuRoster),
    // numeric(5,2) in the database — round here so what we send matches what
    // comes back, and client-side averages agree with SQL aggregates.
    user_avg_rating: Number(teamStrength(userRoster).toFixed(2)),
    cpu_avg_rating: Number(teamStrength(cpuRoster).toFixed(2)),
    // Post-chemistry ratings: what the simulation actually used.
    user_final_rating: Number((teamStrength(userRoster) + chemistryBoost(userRoster, category)).toFixed(2)),
    cpu_final_rating: Number((teamStrength(cpuRoster) + chemistryBoost(cpuRoster, category)).toFixed(2)),
    series_result: formatSeriesResult(series),
    user_won: series.winner === "user",
    draft_history: serializeDraftHistory(history),
    series_log: serializeSeriesLog(series),
    recap_text: recapText || null,
    recap_source: recapText ? recapSource : null,
  };
}

/** How long a cached game history is trusted before it's downloaded whole again. */
export const GAME_CACHE_FULL_REFRESH_MS = 7 * 24 * 3600_000;

/**
 * A cached game history with the games played since it was saved: newest
 * first, each game once (a fresh copy wins over the cached one), at most
 * `limit` games.
 */
export function mergeNewerGames<G extends { id: string; played_at: string }>(
  fresh: readonly G[],
  cached: readonly G[],
  limit: number,
): G[] {
  const byId = new Map<string, G>();
  for (const g of cached) byId.set(g.id, g);
  for (const g of fresh) byId.set(g.id, g);
  return Array.from(byId.values())
    .sort((a, b) => (a.played_at < b.played_at ? 1 : a.played_at > b.played_at ? -1 : 0))
    .slice(0, Math.max(0, limit));
}
