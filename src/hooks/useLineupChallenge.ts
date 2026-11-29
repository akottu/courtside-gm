"use client";

import { fetchChallenge, type Challenge } from "@/data/lineupChallenges";
import { useAsync, type AsyncState } from "./useAsync";

export type { Challenge };

/** A "beat my lineup" challenge by id; `failed` when it doesn't exist or can't load. */
export function useLineupChallenge(id: string): AsyncState<Challenge> {
  return useAsync(async () => {
    const r = await fetchChallenge(id);
    if (!r.ok) throw new Error(r.error);
    return r.challenge;
  }, [id]);
}
