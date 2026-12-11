import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchUserGames } from "@/data/gameRecords";
import type { GameRecord } from "@/domain/gameRecord";
import { evaluateAchievements } from "@/domain/progression/achievements";
import { buildStyle, parseStyle } from "@/domain/progression/cosmetics";
import { isPoolTierUnlocked, POOL_CONDITIONS, poolDisplayInfo } from "@/domain/progression/poolUnlocks";
import { planBotErrand } from "@/domain/pvp/botWardrobe";
import type { Bot } from "@/domain/pvp/bots";
import { syncPoolUnlocks } from "./rewards";
import { buyItem } from "./shop";
import { modeStatusFor } from "./modeUnlocks";

/**
 * One shopping errand for an AI GM (src/domain/pvp/botWardrobe): works out
 * what it has earned from its games, then buys and wears what it picked.
 * Returns a line for the tick's log, or null when it did nothing.
 */
export async function botShop(
  db: SupabaseClient,
  bot: Bot,
  visit: number,
  /** The bot's games, when the errand already has them: an errand buying twice downloads them once. */
  known?: GameRecord[],
): Promise<string | null> {
  const games = known ? { ok: true as const, games: known } : await fetchUserGames(db, bot.id);
  if (!games.ok) throw new Error(`games: ${games.error}`);
  await syncPoolUnlocks(db, bot.id);
  const [{ data: profile, error }, { count: wins }] = await Promise.all([
    db
      .from("profiles")
      .select("coins, avatar_url, purchased_cosmetics, purchased_pools, unlocked_pools")
      .eq("id", bot.id)
      .single(),
    db
      .from("games")
      .select("id", { count: "exact", head: true })
      .eq("user_id", bot.id)
      .eq("user_won", true)
      .neq("mode", "group"),
  ]);
  if (error || !profile) throw new Error(`profile: ${error?.message ?? "missing"}`);

  const bought = (profile.purchased_pools as string[] | null) ?? [];
  const unlocked = (profile.unlocked_pools as string[] | null) ?? [];
  const achievements = Array.from(
    evaluateAchievements(games.games.map((game) => ({ kind: "game" as const, at: game.played_at, game }))).keys(),
  );
  const plan = planBotErrand(
    bot,
    {
      coins: Number(profile.coins ?? 0),
      style: parseStyle(profile.avatar_url as string | null),
      cosmetics: (profile.purchased_cosmetics as string[] | null) ?? [],
      achievements,
      pools: POOL_CONDITIONS.filter(
        (c) => c.cost > 0 && !bought.includes(c.poolId) && isPoolTierUnlocked(c.poolId, wins ?? 0, unlocked),
      ).map((c) => ({ id: c.poolId, name: poolDisplayInfo(c.poolId).name, cost: c.cost })),
      modes: (await modeStatusFor(db, bot.id))
        .filter((m) => !m.unlocked && m.forSale)
        .map((m) => ({ id: m.id, name: m.name, cost: m.cost })),
    },
    visit,
  );
  if (!plan) return null;

  if (plan.buy) {
    const result = await buyItem(db, bot.id, plan.buy.column, plan.buy.item, plan.buy.cost);
    if (result === "poor" || result === "needs") return null;
  }
  if (plan.wear) {
    const { error: wearError } = await db
      .from("profiles")
      .update({ avatar_url: buildStyle(plan.wear) ?? "none" })
      .eq("id", bot.id);
    if (wearError) throw new Error(`wear: ${wearError.message}`);
  }
  return `${bot.name} ${plan.note}`;
}
