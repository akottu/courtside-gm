import type { MonthResult } from "@/domain/modes/franchise";

/** A finished Franchise of the Month: final standings with rosters, the playoffs and the champion. */
export async function fetchFranchiseMonth(month: string): Promise<MonthResult> {
  const res = await fetch(`/api/franchise?view=results&month=${encodeURIComponent(month)}`);
  const body = (await res.json().catch(() => null)) as { result?: MonthResult; error?: string } | null;
  if (!res.ok || !body?.result) throw new Error(body?.error ?? "Couldn't load that month.");
  return body.result;
}
