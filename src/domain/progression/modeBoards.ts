/**
 * The two mode boards that aren't ranked by rating first: Gauntlet (best
 * streak, then rating) and Playoff Run (titles, then rating). The modes page
 * shows them, New game places you on them, and the hourly pay
 * (src/domain/progression/ratingPay) pays them, from the same rule:
 * RATING_BOARD_MIN_GAMES games in the mode and one in the last
 * RATING_ACTIVE_DAYS days.
 */
import { groupModeForUnlock } from "@/domain/pvp/groupModes";
import { activeSince, RATING_BOARD_MIN_GAMES, RATING_PAY_PLACES } from "./ratingPay";

export interface BoardGame {
  user_id: string;
  user_won: boolean;
  series_result: string | null;
  played_at: string;
}

export interface BoardRow {
  user_id: string;
  wins: number;
  losses: number;
  /** What the board ranks by, best first (Gauntlet: [best streak, rating]; Playoff Run: [titles, rating]). */
  rank: number[];
}

/** Where a GM stands on one mode's board (New game's tiles): their place, and what the board ranks by first
 *  if it isn't the rating (Gauntlet's best streak "🔥 7", Playoff Run's titles "🏆 3"). */
export interface BoardPlace {
  place: number | null;
  lead?: string;
}

/** A GM's rating in the mode, to rank by after the board's own column (0 for none yet). */
export type RatingOf = (userId: string) => number;

/** The ratings these boards rank by second (the ratings table's format). */
export const SOLO_GAUNTLET_FORMAT = "solo-gauntlet";
export const PLAYOFF_RUN_FORMAT = "playoff-run";

/** The pay keys for these boards (ratingPay's RANKED_PAY_BOARDS). */
export const GAUNTLET_STREAK_BOARD = "gauntlet-streak";
export const PLAYOFF_RUNS_BOARD = "playoff-runs";

/** How one mode's standings rank: by its own board first (Gauntlet's streak, Playoff Run's titles), or by rating. */
export interface ModeStanding {
  ranksBy: "streak" | "titles" | "rating";
  /** The rating it reads (the ratings table's format): The Cut, New game's "group-gauntlet", is rated as "gauntlet". */
  ratingFormat: string;
  /** Its own board's pay key, when it isn't ranked by rating (ratingPay's RANKED_PAY_BOARDS). */
  ownBoard: string | null;
}

/** The modes whose boards aren't ranked by rating first. */
const OWN_BOARDS: Record<string, Pick<ModeStanding, "ranksBy" | "ownBoard">> = {
  gauntlet: { ranksBy: "streak", ownBoard: GAUNTLET_STREAK_BOARD },
  "playoff-run": { ranksBy: "titles", ownBoard: PLAYOFF_RUNS_BOARD },
};

/** How a mode's standings rank, by its New game id (src/domain/modes/catalog). */
export function modeStanding(modeId: string): ModeStanding {
  const own = Object.hasOwn(OWN_BOARDS, modeId) ? OWN_BOARDS[modeId] : { ranksBy: "rating" as const, ownBoard: null };
  return { ...own, ratingFormat: groupModeForUnlock(modeId)?.ratingKey ?? modeId };
}

/** Playoff Runs saved from here on are 16-team brackets (four rounds); earlier ones were 8-team (three). */
export const PLAYOFF_SIXTEEN_FROM = "2026-12-06T10:30:00Z";

/**
 * How deep a saved Playoff run went, counted from the title: 3 = champion,
 * 2 = lost the Finals, 1 = lost a semifinal, 0 = out before that. Bracket
 * saves store "roundsWon-lost" (8-team: "2-1" lost the Finals; 16-team, from
 * PLAYOFF_SIXTEEN_FROM: "3-1" did); the very first version stored a 7-game
 * series score ("4-2"), which only tells us whether the run ended in a title.
 */
export function playoffRoundsWon(seriesResult: string | null, won: boolean, playedAt?: string): number {
  if (won) return 3;
  const rounds = playedAt && playedAt >= PLAYOFF_SIXTEEN_FROM ? 4 : 3;
  const [a, b] = (seriesResult ?? "").split("-").map(Number);
  if (!Number.isFinite(a) || !Number.isFinite(b) || a + b > rounds) return 0;
  return Math.min(Math.max(a - (rounds - 3), 0), 2);
}

/** Higher wins in each column, left to right. */
export function compareRank(a: number[], b: number[]): number {
  for (let i = 0; i < a.length; i++) if (b[i] !== a[i]) return b[i] - a[i];
  return 0;
}

/** Everyone on a board, in order (pay and the standings take the top RATING_PAY_PLACES). */
function board(
  games: BoardGame[],
  now: Date,
  fold: (acc: number[], g: BoardGame, state: { streak: number }) => number[],
  start: () => number[],
  ratingOf: RatingOf,
): BoardRow[] {
  const since = activeSince(now).getTime();
  const byUser = new Map<string, { row: BoardRow; last: number; state: { streak: number } }>();
  for (const g of [...games].sort((a, b) => a.played_at.localeCompare(b.played_at))) {
    const rec = byUser.get(g.user_id) ?? {
      row: { user_id: g.user_id, wins: 0, losses: 0, rank: start() },
      last: 0,
      state: { streak: 0 },
    };
    if (g.user_won) rec.row.wins++;
    else rec.row.losses++;
    rec.row.rank = fold(rec.row.rank, g, rec.state);
    rec.last = Math.max(rec.last, Date.parse(g.played_at));
    byUser.set(g.user_id, rec);
  }
  return Array.from(byUser.values())
    .filter((r) => r.row.wins + r.row.losses >= RATING_BOARD_MIN_GAMES && r.last >= since)
    .map((r) => ({ ...r.row, rank: [...r.row.rank, Math.round(ratingOf(r.row.user_id))] }))
    .sort(
      (a, b) =>
        compareRank(a.rank, b.rank) ||
        b.wins - a.wins ||
        b.wins + b.losses - (a.wins + a.losses) ||
        a.user_id.localeCompare(b.user_id),
    );
}

/** A GM's place on a board (1 = first), or null while they aren't on it. */
export function placeOn(rows: BoardRow[], userId: string): number | null {
  const i = rows.findIndex((r) => r.user_id === userId);
  return i < 0 ? null : i + 1;
}

/** The top of a board: the places the standings show and the hour pays. */
export const topOf = (rows: BoardRow[]) => rows.slice(0, RATING_PAY_PLACES);

/** A GM's longest run of straight wins in these games (Gauntlet's first column). */
export function bestStreak(games: BoardGame[]): number {
  let best = 0;
  let streak = 0;
  for (const g of [...games].sort((a, b) => a.played_at.localeCompare(b.played_at))) {
    streak = g.user_won ? streak + 1 : 0;
    best = Math.max(best, streak);
  }
  return best;
}

/** How many of these Playoff runs ended in a title (Playoff Run's first column). */
export const titlesWon = (games: BoardGame[]) =>
  games.filter((g) => playoffRoundsWon(g.series_result, g.user_won, g.played_at) >= 3).length;

/** Gauntlet: longest run of straight wins, then Gauntlet rating (ties: more wins). */
export const gauntletStreakBoard = (games: BoardGame[], now: Date, ratingOf: RatingOf = () => 0) =>
  board(
    games,
    now,
    ([best], g, s) => {
      s.streak = g.user_won ? s.streak + 1 : 0;
      return [Math.max(best, s.streak)];
    },
    () => [0],
    ratingOf,
  );

/** Playoff Run: titles, then Playoff Run rating (ties: more wins). */
export const playoffRunBoard = (games: BoardGame[], now: Date, ratingOf: RatingOf = () => 0) =>
  board(
    games,
    now,
    ([titles], g) => [titles + (playoffRoundsWon(g.series_result, g.user_won, g.played_at) >= 3 ? 1 : 0)],
    () => [0],
    ratingOf,
  );
