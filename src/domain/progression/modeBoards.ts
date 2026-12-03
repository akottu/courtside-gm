/**
 * The two mode boards that aren't ranked by rating: Gauntlet (best streak)
 * and Playoff Run (titles, then finals, semis and runs). The modes page shows
 * them and the hourly pay (src/domain/progression/ratingPay) pays them, from
 * the same rule: RATING_BOARD_MIN_GAMES games in the mode and one in the last
 * RATING_ACTIVE_DAYS days.
 */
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
  /** What the board ranks by, best first (Gauntlet: [best streak]; Playoff Run: [titles, finals, semis, runs]). */
  rank: number[];
}

/** The pay keys for these boards (ratingPay's RANKED_PAY_BOARDS). */
export const GAUNTLET_STREAK_BOARD = "gauntlet-streak";
export const PLAYOFF_RUNS_BOARD = "playoff-runs";

/**
 * How many rounds a saved Playoff run won (0 = out in the quarterfinals,
 * 3 = champion). Bracket saves store "roundsWon-lost" (e.g. "2-1" lost the
 * Finals, "3-0" won it); the very first version stored a 7-game series score
 * ("4-2"), which only tells us whether the run ended in a title.
 */
export function playoffRoundsWon(seriesResult: string | null, won: boolean): number {
  if (won) return 3;
  const [a, b] = (seriesResult ?? "").split("-").map(Number);
  if (!Number.isFinite(a) || !Number.isFinite(b) || a + b > 3) return 0;
  return Math.min(Math.max(a, 0), 2);
}

/** Higher wins in each column, left to right. */
export function compareRank(a: number[], b: number[]): number {
  for (let i = 0; i < a.length; i++) if (b[i] !== a[i]) return b[i] - a[i];
  return 0;
}

function board(
  games: BoardGame[],
  now: Date,
  fold: (acc: number[], g: BoardGame, state: { streak: number }) => number[],
  start: () => number[],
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
    .map((r) => r.row)
    .sort(
      (a, b) =>
        compareRank(a.rank, b.rank) ||
        b.wins - a.wins ||
        b.wins + b.losses - (a.wins + a.losses) ||
        a.user_id.localeCompare(b.user_id),
    )
    .slice(0, RATING_PAY_PLACES);
}

/** Gauntlet: longest run of straight wins (ties: more wins). */
export const gauntletStreakBoard = (games: BoardGame[], now: Date) =>
  board(
    games,
    now,
    ([best], g, s) => {
      s.streak = g.user_won ? s.streak + 1 : 0;
      return [Math.max(best, s.streak)];
    },
    () => [0],
  );

/** Playoff Run: titles, then finals, semis and runs. */
export const playoffRunBoard = (games: BoardGame[], now: Date) =>
  board(
    games,
    now,
    ([titles, finals, semis, runs], g) => {
      const rounds = playoffRoundsWon(g.series_result, g.user_won);
      return [titles + (rounds >= 3 ? 1 : 0), finals + (rounds >= 2 ? 1 : 0), semis + (rounds >= 1 ? 1 : 0), runs + 1];
    },
    () => [0, 0, 0, 0],
  );
