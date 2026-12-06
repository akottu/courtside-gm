import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { planBackpay, type BackpayGame, type LedgerRow } from "@/domain/pvp/botBackpay";
import { BOTS, BOT_IDS } from "@/domain/pvp/bots";
import { franchisePrize } from "@/domain/modes/franchise";
import { RATING_PAY_SOURCE } from "@/domain/progression/ratingPay";
import { currentChallenge, previousChallenge } from "@/domain/progression/weeklyChallenge";
import { easternMidnight } from "@/data/homeLoaders";
import { payDailyBoard, payWeeklyBoard } from "./leaderboardPayouts";
import { finishedMonths, monthResult } from "./franchiseServer";
import { DAILY_COIN_CAP } from "./rewards";

/** Recorded in one_time_updates once every part has run. */
export const BOT_BACKPAY_ID = "2026-12-02-bot-backpay";

/** Sources that were always paid outside the daily cap. */
const UNCAPPED = [RATING_PAY_SOURCE, "daily_place", "weekly_place", "franchise"];

/**
 * Pays the AI GMs what people would have been paid for everything they did
 * before bots were paid like people: their games (src/domain/pvp/botBackpay),
 * their Daily Draft and Weekly Challenge places, and their Franchise playoff
 * finishes. Every payment is a coin ledger row under the same key the live
 * rewards use, so running this again (or alongside them) pays nothing twice;
 * it marks itself done once a run gets through everything.
 */
export async function backpayBots(db: SupabaseClient, deadline: number): Promise<string[]> {
  const { data: done } = await db.from("one_time_updates").select("id").eq("id", BOT_BACKPAY_ID).maybeSingle();
  if (done) return [];
  const log: string[] = [];

  // 1. Games, Gauntlet levels, streak days and missions, bot by bot.
  for (const bot of BOTS) {
    if (Date.now() > deadline) return [...log, "backpay: out of time, continues next pass"];
    const [{ data: games, error }, { data: ledger, error: ledgerError }] = await Promise.all([
      db
        .from("games")
        .select(
          "id, played_at, mode, user_won, series_result, category, challenge_week, cpu_avg_rating, user_avg_rating",
        )
        .eq("user_id", bot.id)
        .order("played_at", { ascending: true })
        .limit(10_000),
      db.from("coin_awards").select("source, ref, amount, day").eq("user_id", bot.id).limit(50_000),
    ]);
    if (error || ledgerError) throw new Error(`backpay ${bot.name}: ${(error ?? ledgerError)!.message}`);
    const owed = planBackpay((games ?? []) as BackpayGame[], (ledger ?? []) as LedgerRow[], DAILY_COIN_CAP, UNCAPPED);
    if (owed.length === 0) continue;
    const { data: inserted, error: insertError } = await db
      .from("coin_awards")
      .upsert(
        owed.map((r) => ({ user_id: bot.id, ...r })),
        { onConflict: "user_id,source,ref", ignoreDuplicates: true },
      )
      .select("amount");
    if (insertError) throw new Error(`backpay ${bot.name}: ${insertError.message}`);
    const amount = (inserted ?? []).reduce((s, r) => s + (r.amount as number), 0);
    if (amount > 0) {
      const { error: rpcError } = await db.rpc("award_coins_server", { uid: bot.id, amount });
      if (rpcError) throw new Error(`backpay ${bot.name}: ${rpcError.message}`);
    }
    log.push(`backpay ${bot.name}: +${amount} for ${(inserted ?? []).length} rewards`);
  }

  // 2. Daily Draft places, every closed day since the bots' first game.
  const { data: first } = await db
    .from("games")
    .select("played_at")
    .in("user_id", BOT_IDS)
    .order("played_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  const today = easternMidnight(new Date());
  if (first) {
    for (let day = easternMidnight(new Date(first.played_at as string)); day < today; ) {
      if (Date.now() > deadline) return [...log, "backpay: out of time, continues next pass"];
      const noon = new Date(day.getTime() + 12 * 3600_000);
      log.push(...(await payDailyBoard(db, noon, { onlyBots: true })));
      day = easternMidnight(new Date(day.getTime() + 36 * 3600_000));
    }

    // 3. Weekly Challenge places, every closed week since then.
    const firstAt = new Date(first.played_at as string);
    const current = currentChallenge(new Date()).week;
    for (let at = new Date(); ; at = new Date(at.getTime() - 7 * 86_400_000)) {
      const week = previousChallenge(at);
      if (week.week === current || week.endsAt.getTime() > Date.now()) continue;
      if (week.endsAt.getTime() < firstAt.getTime()) break;
      log.push(...(await payWeeklyBoard(db, week.week, { onlyBots: true })));
    }
  }

  // 4. Franchise playoff prizes from finished months.
  for (const { month } of await finishedMonths(db)) {
    const result = await monthResult(db, month);
    if (!result) continue;
    for (const team of result.standings.filter((t) => t.bot)) {
      const prize = franchisePrize(team.userId, result.bracket, result.champion);
      if (prize <= 0) continue;
      const { data: row } = await db
        .from("coin_awards")
        .upsert(
          { user_id: team.userId, source: "franchise", ref: month, amount: prize, day: month },
          { onConflict: "user_id,source,ref", ignoreDuplicates: true },
        )
        .select("amount");
      if (row && row.length > 0) {
        await db.rpc("award_coins_server", { uid: team.userId, amount: prize });
        log.push(`backpay ${team.name}: franchise ${month} +${prize}`);
      }
    }
  }

  await db.from("one_time_updates").insert({ id: BOT_BACKPAY_ID });
  return [...log, "backpay: done"];
}
