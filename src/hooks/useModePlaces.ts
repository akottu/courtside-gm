"use client";

import { fetchMyPlaces } from "@/data/modeStandings";
import type { BoardPlace } from "@/domain/progression/modeBoards";
import { useAsync } from "./useAsync";

/**
 * The player's place on each mode's board, by rating format (place null where
 * they aren't on it; Gauntlet and Playoff Run also give their streak or
 * titles), for New game's tiles. Null while loading or signed out.
 */
export function useModePlaces(userId: string | null): Record<string, BoardPlace> | null {
  const state = useAsync(async () => (userId ? fetchMyPlaces(userId) : null), [userId]);
  return state.status === "done" ? state.data : null;
}
