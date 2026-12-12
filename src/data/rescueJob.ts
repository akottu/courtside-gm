/** Rescue Job: sending today's try (/api/rescue-job). */
import type { RatedOutcome } from "./dailyRatings";
import { postAsUser } from "./getAccessToken";

export interface RescueSent {
  won: boolean;
  seriesResult: string;
  teamScore: number;
  cpuScore: number;
  counted: boolean;
  rating: RatedOutcome | null;
}

/** A try: today's (`day`) or a practice rescue (`puzzle`); the server replays the bids and rates the first. */
export function submitRescue(
  which: { day: string } | { puzzle: string },
  moves: number[],
): Promise<({ ok: true } & RescueSent) | { ok: false; error: string }> {
  return postAsUser<RescueSent>("/api/rescue-job", { ...which, moves });
}
