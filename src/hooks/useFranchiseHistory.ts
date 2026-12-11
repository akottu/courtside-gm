import { fetchFranchiseHistory } from "@/data/franchiseHistory";
import { supabase } from "@/data/supabase";
import type { FranchiseMonthResult, FranchiseMonthTeam } from "@/domain/progression/bestLineups";
import { useAsync, type AsyncState } from "./useAsync";

/** A GM's Franchise of the Month teams and finishes, for their profile. */
export function useFranchiseHistory(
  userId: string,
): AsyncState<{ teams: FranchiseMonthTeam[]; results: FranchiseMonthResult[] } | null> {
  return useAsync(async () => (supabase ? fetchFranchiseHistory(supabase, userId) : null), [userId]);
}
