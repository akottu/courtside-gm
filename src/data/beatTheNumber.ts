/** Power Golf: sending today's try (/api/beat-the-number). */
import type { RatedOutcome } from "./dailyRatings";
import { postAsUser } from "./getAccessToken";

export type BeatSubmitResult =
  | {
      ok: true;
      won: boolean;
      cost: number;
      par: number;
      seriesResult: string;
      counted: boolean;
      rating: RatedOutcome | null;
    }
  | { ok: false; error: string };

/** A try: today's (`day`) or a practice puzzle (`puzzle`); the server replays the picks and rates the first. */
export function submitBeat(which: { day: string } | { puzzle: string }, picks: number[]): Promise<BeatSubmitResult> {
  return postAsUser<{
    won: boolean;
    cost: number;
    par: number;
    seriesResult: string;
    counted: boolean;
    rating: RatedOutcome | null;
  }>("/api/beat-the-number", { ...which, picks });
}
