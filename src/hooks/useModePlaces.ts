"use client";

import { fetchMyPlaces } from "@/data/modeStandings";
import { useAsync } from "./useAsync";

/**
 * The player's place on each mode's rating board, by rating format (null
 * where they aren't on it), for New game's tiles. Null while loading or signed out.
 */
export function useModePlaces(userId: string | null): Record<string, number | null> | null {
  const state = useAsync(async () => (userId ? fetchMyPlaces(userId) : null), [userId]);
  return state.status === "done" ? state.data : null;
}
