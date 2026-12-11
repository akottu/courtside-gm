/**
 * Server-side pool lock check. Validates that a user has unlocked a pool
 * before allowing them to create a PvP or group match in it.
 */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { isPoolUnlocked } from "@/domain/progression/poolUnlocks";

/**
 * Which pools the user can play: a check built from their win count and
 * purchased/unlocked pools (two reads, then as many checks as needed).
 */
export async function playablePools(db: SupabaseClient, userId: string): Promise<(poolId: string) => boolean> {
  const [winsResult, profileResult] = await Promise.all([
    db
      .from("games")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("user_won", true)
      .neq("mode", "group"),
    db.from("profiles").select("purchased_pools, unlocked_pools").eq("id", userId).maybeSingle(),
  ]);

  const wins = winsResult.count ?? 0;
  const purchased = (profileResult.data?.purchased_pools as string[]) ?? [];
  const unlocked = (profileResult.data?.unlocked_pools as string[]) ?? [];

  return (poolId) => isPoolUnlocked(poolId, wins, purchased, unlocked);
}

/** Returns true if the user can play the given pool. */
export async function canUserPlayPool(db: SupabaseClient, userId: string, poolId: string): Promise<boolean> {
  return (await playablePools(db, userId))(poolId);
}
