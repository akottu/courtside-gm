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

/** Today's try: the server replays the bids and keeps the first. */
export function submitRescue(
  day: string,
  moves: number[],
): Promise<({ ok: true } & RescueSent) | { ok: false; error: string }> {
  return postAsUser<RescueSent>("/api/rescue-job", { day, moves });
}
