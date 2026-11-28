/**
 * Closes group games whose clock ran out with nobody around to call it: a
 * Gauntlet past its deadline, or a sealed-list Playoff Run past its list
 * deadline (missing lists pass on everyone). Normally whoever opens the game
 * after the clock does this; the daily job catches the rest, so a week-long
 * Online game still settles if nobody comes back.
 */
import "server-only";
import { finishGauntlet } from "./groupGauntletServer";
import { resolve } from "./groupPlayoffServer";
import { loadGroup } from "./groupServer";
import type { SupabaseClient } from "@supabase/supabase-js";

export async function closeExpiredGroups(db: SupabaseClient): Promise<string[]> {
  const now = new Date().toISOString();
  const out: string[] = [];
  const { data: gauntlets } = await db
    .from("group_matches")
    .select("id")
    .eq("status", "active")
    .eq("mode", "gauntlet")
    .lt("round_deadline", now)
    .limit(50);
  for (const g of gauntlets ?? []) {
    try {
      await finishGauntlet(db, g.id as string);
      out.push(`gauntlet ${g.id}: closed`);
    } catch (e) {
      out.push(`gauntlet ${g.id}: ${(e as Error).message}`);
    }
  }
  const { data: sealed } = await db
    .from("group_matches")
    .select("id")
    .eq("status", "active")
    .eq("format", "sealed")
    .lt("list_deadline", now)
    .limit(50);
  for (const g of sealed ?? []) {
    try {
      const { match, members } = await loadGroup(db, g.id as string);
      await resolve(db, match, members, true);
      out.push(`sealed group ${g.id}: played out`);
    } catch (e) {
      out.push(`sealed group ${g.id}: ${(e as Error).message}`);
    }
  }
  return out;
}
