import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { RATING_PAY_SOURCE } from "@/domain/progression/ratingPay";
import { ACHIEVEMENT_PAY_SOURCE } from "@/domain/progression/achievementTiers";
import { currentDay } from "@/domain/progression/missions";
import { COINS, PRIZE_SOURCES } from "@/domain/progression/coins";

/** Most coins one player can earn per Eastern day from games, missions and streaks. */
export const DAILY_COIN_CAP = COINS.DAILY_CAP;

/** Ledger sources that don't count toward the cap: hourly rating pay, board prizes and achievements. */
export const UNCAPPED_SOURCES: readonly string[] = [RATING_PAY_SOURCE, ACHIEVEMENT_PAY_SOURCE, ...PRIZE_SOURCES];

/**
 * Record an award in the ledger and credit it. Returns the amount actually
 * credited: 0 if this exact award was already made, less than asked if the
 * daily cap is nearly reached.
 */
export async function grant(
  db: SupabaseClient,
  userId: string,
  source: string,
  ref: string,
  amount: number,
): Promise<number> {
  if (amount <= 0) return 0;
  const day = currentDay();
  // Hourly rating pay, board prizes and achievements don't count toward the cap (UNCAPPED_SOURCES).
  const { data: today } = await db
    .from("coin_awards")
    .select("amount")
    .eq("user_id", userId)
    .eq("day", day)
    .not("source", "in", `(${UNCAPPED_SOURCES.join(",")})`);
  const earned = (today ?? []).reduce((sum, r) => sum + (r.amount as number), 0);
  const credit = Math.min(amount, DAILY_COIN_CAP - earned);
  if (credit <= 0) return 0;

  const { error } = await db.from("coin_awards").insert({ user_id: userId, source, ref, amount: credit, day });
  if (error) {
    if (error.code === "23505") return 0; // already awarded
    throw new Error(`coin ledger: ${error.message}`);
  }
  const { error: rpcError } = await db.rpc("award_coins_server", { uid: userId, amount: credit });
  if (rpcError) throw new Error(`award_coins_server: ${rpcError.message}`);
  return credit;
}
