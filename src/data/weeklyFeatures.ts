/**
 * The home page's weekly features (src/domain/progression/weeklyFeatures): last week's, worked out once by the bots
 * job (src/server/weeklyFeatures) and saved as one row of weekly_features, which anyone can read.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { featuredWeek, type ShownFeatures } from "@/domain/progression/weeklyFeatures";

/** Last week's features at `now`; null when they haven't been worked out yet (or the week had none). */
export async function loadWeeklyFeatures(db: SupabaseClient, now = new Date()): Promise<ShownFeatures | null> {
  const { ref } = featuredWeek(now);
  const { data, error } = await db.from("weekly_features").select("features").eq("week", ref).maybeSingle();
  if (error) throw new Error(`weekly features: ${error.message}`);
  return (data?.features as ShownFeatures | undefined) ?? null;
}
