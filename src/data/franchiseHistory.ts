import type { SupabaseClient } from "@supabase/supabase-js";
import type { FranchiseMonthResult, FranchiseMonthTeam } from "@/domain/progression/bestLineups";

/** The most months a profile looks back over. */
const MONTHS = 24;

/**
 * A GM's Franchise of the Month teams and where they finished (both tables are
 * public), for their profile's best teams. Only the finished months they were
 * in are read, and each month's standings once.
 */
export async function fetchFranchiseHistory(
  client: SupabaseClient,
  userId: string,
): Promise<{ teams: FranchiseMonthTeam[]; results: FranchiseMonthResult[] }> {
  const [teams, results] = await Promise.all([
    client
      .from("franchise_teams")
      .select("month, roster, coach")
      .eq("user_id", userId)
      .order("month", { ascending: false })
      .limit(MONTHS),
    client
      .from("franchise_results")
      .select("month, standings")
      .filter("standings", "cs", JSON.stringify([{ userId }]))
      .order("month", { ascending: false })
      .limit(MONTHS),
  ]);
  if (teams.error) throw new Error(teams.error.message);
  if (results.error) throw new Error(results.error.message);
  return {
    teams: (teams.data ?? []) as FranchiseMonthTeam[],
    results: ((results.data ?? []) as { month: string; standings: { userId: string; rank: number; score: number }[] }[])
      .map((r) => {
        const mine = r.standings.find((s) => s.userId === userId);
        return mine ? { month: r.month, rank: mine.rank, score: mine.score, teams: r.standings.length } : null;
      })
      .filter((r): r is FranchiseMonthResult => r !== null),
  };
}
