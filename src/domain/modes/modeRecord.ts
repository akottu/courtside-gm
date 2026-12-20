/**
 * The saved shape of a game in the alternative modes (Blacktop, Full GM,
 * Gauntlet, Playoff Run, …): which modes exist and how their rosters, draft
 * history and series are written to public.games. Saved by data/modeSave.ts;
 * the server's bot games use the same builders.
 */
import type { HistoryEntry } from "@/domain/draft/draft";
import { serializeDraftHistory, type SavedSeriesGame } from "@/domain/gameRecord";
import type { RosterEntry } from "@/domain/types";

/** The alternative modes a game against the CPU is saved in (games.mode; a Standard game is "cpu"). */
export const SAVED_GAME_MODES = [
  "blacktop",
  "full-gm",
  "gauntlet",
  "playoff-run",
  "mystery",
  "deficit",
  "nomination",
  "sunk-cost",
  "xfactor",
  "second-price",
  "open-book",
  "give-and-take",
  "luxury-tax",
  "steal",
  "bidding-war",
  "sealed-list",
  "package-deal",
  "falling-price",
  "downhill",
  "one-man-show",
  "snake-draft",
  "mulligan",
  "locker-room",
  "cut-and-choose",
  "franchise-tag",
  "pick-auction",
  "stock-market",
  "cinderella",
  "survivor",
] as const;

export type GameMode = (typeof SAVED_GAME_MODES)[number];

/** Minimal roster slot that any mode can produce. */
export interface ModeRosterSlot {
  player_id: number;
  name: string;
  rating: number;
  position_assigned: string;
  bid_amount: number;
  effective_rating: number;
  team: string | null;
  number: number | null;
  season?: number;
  positions?: string[];
  /** He wore "00" (number is 0). */
  double_zero?: boolean;
}

/** Convert a generic (RosterEntry | null)[] into SavedRosterSlot[] for the DB. */
export function serializeModeRoster(roster: (RosterEntry | null)[], positionLabels: string[]): ModeRosterSlot[] {
  return roster.flatMap((entry, i) =>
    entry
      ? [
          {
            player_id: entry.player.id,
            name: entry.player.name,
            rating: entry.player.rating,
            position_assigned: positionLabels[i] ?? `Slot ${i + 1}`,
            bid_amount: entry.paid,
            effective_rating: entry.player.rating, // modes compute their own effective rating
            team: entry.player.teams?.[0] ?? null,
            number: entry.player.number ?? null,
            ...(entry.player.season ? { season: entry.player.season, positions: entry.player.positions } : {}),
            ...(entry.player.doubleZero ? { double_zero: true } : {}),
          },
        ]
      : [],
  );
}

/** A mode's games, saved in the same shape as the standard game's series log. */
export function seriesLogOf(series: {
  games: { game: number; userScore: number; cpuScore: number; userWin: boolean; userHomeCourt?: boolean }[];
}): SavedSeriesGame[] {
  return series.games.map((g) => ({
    game: g.game,
    user_score: g.userScore,
    cpu_score: g.cpuScore,
    user_win: g.userWin,
    user_home_court: g.userHomeCourt ?? false,
  }));
}

/** A mode's draft history, saved in the same shape as the standard game's. */
export function historyOf(history: HistoryEntry[]) {
  return serializeDraftHistory(history);
}
