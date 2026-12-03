"use client";

import { useEffect } from "react";
import { fetchFranchiseTable, type ScoredTeam } from "@/data/homeLoaders";
import { useCachedState } from "./useCachedState";

export type { ScoredTeam };

/**
 * This month's Franchise power rankings (every team's score, the top ones
 * named): the server-built page's copy or last visit's at once, then fresh.
 */
export function useFranchiseTable(month: string, seeded?: ScoredTeam[]): ScoredTeam[] | null {
  const [table, setTable] = useCachedState<ScoredTeam[]>(`franchise:${month}`, seeded);
  useEffect(() => {
    let cancelled = false;
    void fetchFranchiseTable().then((t) => {
      if (!cancelled && t) setTable(t);
    });
    return () => {
      cancelled = true;
    };
  }, [month, setTable]);
  return table ?? null;
}
