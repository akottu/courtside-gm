/** Sending a finished daily puzzle to be rated (src/server/dailyRatings.ts). */
import { postAsUser } from "./getAccessToken";

/** How a rated try went: win, draw or loss against the day's puzzle, and the ratings after. */
export interface RatedOutcome {
  /** False when it wasn't the first try (nothing moved). */
  rated: boolean;
  result: 1 | 0.5 | 0;
  rating: number;
  change: number;
  puzzleRating: number;
  /** Coins the first try at the day's puzzle earned. */
  coins?: number;
}

/** Today's Starting Five Grid, replayed and rated on the server. */
export function sendGridTry(day: string, guesses: { row: number; col: number; playerId: number }[]) {
  return postAsUser<{ filled: number; rating: RatedOutcome }>("/api/starting-grid", { day, guesses });
}

/** Today's Connections, replayed and rated on the server (once it's over). */
export function sendConnectionsTry(day: string, guesses: number[][]) {
  return postAsUser<{ won: boolean; mistakes: number; rating: RatedOutcome }>("/api/connections", { day, guesses });
}
