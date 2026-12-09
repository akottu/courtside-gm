/** Beat the Number: sending today's try (/api/beat-the-number). */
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

/** Today's try: the server replays the picks and keeps the first. */
export function submitBeat(day: string, picks: number[]): Promise<BeatSubmitResult> {
  return postAsUser<{
    won: boolean;
    cost: number;
    par: number;
    seriesResult: string;
    counted: boolean;
    rating: RatedOutcome | null;
  }>("/api/beat-the-number", { day, picks });
}
