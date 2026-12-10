/**
 * Coins for being good: every hour, the top 5 GMs on each mode's board are
 * paid by place, every mode and puzzle. Standard pays the most. Most rank by rating; Gauntlet
 * ranks by best streak and Playoff Run by titles (src/domain/progression/
 * modeBoards), and those boards are what's paid for those two modes.
 *
 * To be on a board (and paid) a GM needs RATING_BOARD_MIN_GAMES rated games
 * in that mode and a rated game there in the last RATING_ACTIVE_DAYS days, so
 * a rating nobody defends stops earning. AI GMs are on the boards like
 * anyone, and are paid like anyone.
 */
import { RATING_BOARDS } from "@/domain/modes/modes";

export const RATING_PAY_PLACES = 5;
export const RATING_BOARD_MIN_GAMES = 5;
export const RATING_ACTIVE_DAYS = 14;
/** Coins an hour for 1st..5th. */
export const RATING_HOURLY = {
  standard: [25, 20, 15, 10, 5],
  other: [5, 4, 3, 2, 1],
} as const;
/** The coin ledger's source for these payments (not held to the daily coin cap). */
export const RATING_PAY_SOURCE = "rating_hour";

/** Every rating board is paid, puzzles and solo modes too, except the two paid by their own boards:
 *  Playoff Run (titles, PLAYOFF_RUNS_BOARD) and Gauntlet (best streak), whose ratings are only shown. */
export const RATING_PAY_FORMATS: string[] = RATING_BOARDS.map((b) => b.id).filter(
  (id) => id !== "playoff-run" && id !== "solo-gauntlet",
);
/** The boards that aren't ratings (src/domain/progression/modeBoards keeps their ids in step). */
export const RANKED_PAY_BOARDS = ["gauntlet-streak", "playoff-runs"];

export interface RatingStanding {
  user_id: string;
  format: string;
  rating: number;
  wins: number;
  losses: number;
  /** When the rating last moved (its last rated game). */
  updated_at: string;
}

/** A board's coins an hour, 1st to 5th (none for a rating that isn't paid). */
export const hourlyPrizes = (format: string): readonly number[] =>
  format === "standard"
    ? RATING_HOURLY.standard
    : RATING_PAY_FORMATS.includes(format) || RANKED_PAY_BOARDS.includes(format)
      ? RATING_HOURLY.other
      : [];

/** Coins an hour for a place (1-based) on a mode's board. */
export function hourlyCoins(format: string, place: number): number {
  return hourlyPrizes(format)[place - 1] ?? 0;
}

/** Who can be on a board, said for the page. */
export const RATING_BOARD_RULE = `On the board: ${RATING_BOARD_MIN_GAMES} games in the mode and one in the last ${RATING_ACTIVE_DAYS} days. AI GMs count and get paid too.`;

/** The earliest last game that still counts as active. */
export const activeSince = (now: Date) => new Date(now.getTime() - RATING_ACTIVE_DAYS * 86_400_000);

/** A mode's board: qualified and active, best first (ties: more games, then id, so it's stable). */
export function ratingBoard(rows: RatingStanding[], format: string, now: Date): RatingStanding[] {
  const since = activeSince(now).getTime();
  return rows
    .filter(
      (r) => r.format === format && r.wins + r.losses >= RATING_BOARD_MIN_GAMES && Date.parse(r.updated_at) >= since,
    )
    .sort(
      (a, b) => b.rating - a.rating || b.wins + b.losses - (a.wins + a.losses) || a.user_id.localeCompare(b.user_id),
    )
    .slice(0, RATING_PAY_PLACES);
}

/**
 * Where a player stands on a rating board, from the board's rows rated at
 * least as high as theirs: their place, or null with how many more games put
 * them on it (or that they need a game in the last RATING_ACTIVE_DAYS).
 */
export function placeOnBoard(
  mine: RatingStanding,
  above: RatingStanding[],
  now: Date,
): { place: number | null; gamesNeeded: number; inactive: boolean } {
  const games = mine.wins + mine.losses;
  const gamesNeeded = Math.max(0, RATING_BOARD_MIN_GAMES - games);
  const inactive = Date.parse(mine.updated_at) < activeSince(now).getTime();
  if (gamesNeeded > 0 || inactive) return { place: null, gamesNeeded, inactive };
  const since = activeSince(now).getTime();
  const ahead = above.filter(
    (r) =>
      r.user_id !== mine.user_id &&
      r.format === mine.format &&
      r.wins + r.losses >= RATING_BOARD_MIN_GAMES &&
      Date.parse(r.updated_at) >= since &&
      (r.rating > mine.rating ||
        (r.rating === mine.rating &&
          (r.wins + r.losses > games || (r.wins + r.losses === games && r.user_id < mine.user_id)))),
  ).length;
  return { place: ahead + 1, gamesNeeded: 0, inactive: false };
}

/**
 * A player's place on each mode's rating board (New game's "1953 (1st)"),
 * by rating format: `mine` are their ratings, `all` everyone's in those
 * formats. Null where they aren't on the board yet (too few games, or none
 * lately).
 */
export function placesOnBoards(
  mine: RatingStanding[],
  all: RatingStanding[],
  now: Date,
): Record<string, number | null> {
  const places: Record<string, number | null> = {};
  for (const m of mine) {
    places[m.format] = placeOnBoard(
      m,
      all.filter((r) => r.format === m.format && r.rating >= m.rating),
      now,
    ).place;
  }
  return places;
}

/** A place as a short ordinal: 1st, 2nd, 3rd, 4th, 11th, 21st, 112th. */
export function ordinal(n: number): string {
  const tens = n % 100;
  const suffix = tens >= 11 && tens <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${suffix}`;
}

/** The hour being paid, in UTC ("2026-12-01T06"). */
export const payHour = (now: Date) => now.toISOString().slice(0, 13);

export interface RatingPayment {
  userId: string;
  format: string;
  place: number;
  amount: number;
  /** The ledger ref: one payment per mode, person and hour. */
  ref: string;
}

/**
 * Everyone to pay for `now`'s hour: every rating board, plus `ranked`, the
 * boards ranked by something else, already worked out (best first).
 */
export function ratingPayments(
  rows: RatingStanding[],
  now: Date,
  ranked: { board: string; userIds: string[] }[] = [],
): RatingPayment[] {
  const hour = payHour(now);
  const pay = (format: string, ids: string[]) =>
    ids.slice(0, RATING_PAY_PLACES).map((userId, i) => ({
      userId,
      format,
      place: i + 1,
      amount: hourlyCoins(format, i + 1),
      ref: `${format}@${hour}`,
    }));
  return [
    ...RATING_PAY_FORMATS.flatMap((format) =>
      pay(
        format,
        ratingBoard(rows, format, now).map((r) => r.user_id),
      ),
    ),
    ...ranked.filter((r) => RANKED_PAY_BOARDS.includes(r.board)).flatMap((r) => pay(r.board, r.userIds)),
  ];
}
