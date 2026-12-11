import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { currentDay } from "@/domain/progression/missions";
import {
  GAUNTLET_STREAK_BOARD,
  gauntletStreakBoard,
  PLAYOFF_RUNS_BOARD,
  playoffRunBoard,
  PLAYOFF_RUN_FORMAT,
  SOLO_GAUNTLET_FORMAT,
  type BoardGame,
} from "@/domain/progression/modeBoards";
import {
  activeSince,
  payHour,
  RATING_PAY_FORMATS,
  RATING_PAY_SOURCE,
  ratingPayments,
  type RatingStanding,
} from "@/domain/progression/ratingPay";

/**
 * Pays this hour's rating boards (src/domain/progression/ratingPay), once:
 * each payment is a coin_awards row keyed by person, mode and hour, so the
 * bot tick can call this as often as it runs. Hours nobody ticked through
 * aren't paid later. Returns a line for the tick's log, or null if the hour
 * was already paid.
 */
export async function payRatingHour(db: SupabaseClient, now = new Date()): Promise<string | null> {
  const hour = payHour(now);
  const { count, error: paidError } = await db
    .from("coin_awards")
    .select("user_id", { count: "exact", head: true })
    .eq("source", RATING_PAY_SOURCE)
    .like("ref", `%@${hour}`);
  if (paidError) throw new Error(`coin ledger: ${paidError.message}`);
  if ((count ?? 0) > 0) return null;

  const { data, error } = await db
    .from("ratings")
    .select("user_id, format, rating, wins, losses, updated_at")
    .in("format", RATING_PAY_FORMATS)
    .gte("updated_at", activeSince(now).toISOString());
  if (error) throw new Error(`ratings: ${error.message}`);
  // Gauntlet and Playoff Run are ranked by their games, not a rating.
  const { data: runs, error: runsError } = await db
    .from("games")
    .select("user_id, user_won, series_result, played_at, mode")
    .in("mode", ["gauntlet", "playoff-run"])
    .limit(50_000);
  if (runsError) throw new Error(`runs: ${runsError.message}`);
  const of = (mode: string) => ((runs ?? []) as (BoardGame & { mode: string })[]).filter((g) => g.mode === mode);
  // Their ratings break ties after streaks and titles.
  const { data: runRatings, error: runRatingsError } = await db
    .from("ratings")
    .select("user_id, format, rating")
    .in("format", [SOLO_GAUNTLET_FORMAT, PLAYOFF_RUN_FORMAT]);
  if (runRatingsError) throw new Error(`run ratings: ${runRatingsError.message}`);
  const ratingIn = (format: string) => {
    const by = new Map(
      (runRatings ?? []).filter((r) => r.format === format).map((r) => [r.user_id as string, r.rating as number]),
    );
    return (userId: string) => by.get(userId) ?? 0;
  };
  const payments = ratingPayments((data ?? []) as RatingStanding[], now, [
    {
      board: GAUNTLET_STREAK_BOARD,
      userIds: gauntletStreakBoard(of("gauntlet"), now, ratingIn(SOLO_GAUNTLET_FORMAT)).map((r) => r.user_id),
    },
    {
      board: PLAYOFF_RUNS_BOARD,
      userIds: playoffRunBoard(of("playoff-run"), now, ratingIn(PLAYOFF_RUN_FORMAT)).map((r) => r.user_id),
    },
  ]);
  if (payments.length === 0) return null;

  const day = currentDay();
  const { data: inserted, error: insertError } = await db
    .from("coin_awards")
    .upsert(
      payments.map((p) => ({ user_id: p.userId, source: RATING_PAY_SOURCE, ref: p.ref, amount: p.amount, day })),
      { onConflict: "user_id,source,ref", ignoreDuplicates: true },
    )
    .select("user_id, amount");
  if (insertError) throw new Error(`coin ledger: ${insertError.message}`);

  // One credit per person, for everything they were newly paid this hour.
  const totals = new Map<string, number>();
  for (const row of inserted ?? []) {
    totals.set(row.user_id as string, (totals.get(row.user_id as string) ?? 0) + (row.amount as number));
  }
  for (const [uid, amount] of Array.from(totals)) {
    const { error: rpcError } = await db.rpc("award_coins_server", { uid, amount });
    if (rpcError) throw new Error(`award_coins_server: ${rpcError.message}`);
  }
  const paid = Array.from(totals.values()).reduce((s, n) => s + n, 0);
  return `rating pay ${hour}: ${paid} coins to ${totals.size} GMs`;
}
