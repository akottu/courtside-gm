import { fetchFranchiseHistory, fetchMyFranchiseMonths } from "@/data/franchiseHistory";
import { supabase } from "@/data/supabase";
import type { FranchiseMonthResult, FranchiseMonthTeam } from "@/domain/progression/bestLineups";
import { useAsync, type AsyncState } from "./useAsync";

/** A GM's Franchise of the Month teams and finishes, for their profile. */
export function useFranchiseHistory(
  userId: string,
): AsyncState<{ teams: FranchiseMonthTeam[]; results: FranchiseMonthResult[] } | null> {
  return useAsync(async () => (supabase ? fetchFranchiseHistory(supabase, userId) : null), [userId]);
}

/**
 * The signed-in GM's own Franchise teams in `months` and their finishes, for
 * the home card: loaded only once `enabled` (the card is opened), null signed out.
 */
export function useMyFranchiseMonths(
  userId: string | null,
  months: string[],
  enabled: boolean,
): AsyncState<{ teams: FranchiseMonthTeam[]; results: FranchiseMonthResult[] } | null> {
  const key = months.join(",");
  return useAsync(
    async () => (supabase && userId && enabled ? fetchMyFranchiseMonths(supabase, userId, key.split(",")) : null),
    [userId, key, enabled],
  );
}
