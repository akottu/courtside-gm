/**
 * Every achievement pays coins once, by its tier. Tiers are set by what an achievement asks for
 * (src/content/achievementTiers.json): Bronze for firsts, luck of the draft (a legend, a franchise)
 * and feats most regular players have; Silver for the middle; Gold for what few have done (and
 * anything that unlocks a Premium item); Platinum for the hardest. A new achievement needs a tier
 * there: a test fails without one.
 */
import tiers from "@/content/achievementTiers.json";
import { COINS } from "./coins";

export type AchievementTier = "bronze" | "silver" | "gold" | "platinum";
export const ACHIEVEMENT_TIERS: AchievementTier[] = ["bronze", "silver", "gold", "platinum"];

const TIER_OF = tiers as Record<string, AchievementTier>;

/** The coins each tier pays. */
export const TIER_COINS: Record<AchievementTier, number> = {
  bronze: COINS.ACHIEVEMENT_BRONZE,
  silver: COINS.ACHIEVEMENT_SILVER,
  gold: COINS.ACHIEVEMENT_GOLD,
  platinum: COINS.ACHIEVEMENT_PLATINUM,
};

/** An achievement's tier, or undefined for an unknown id. */
export function achievementTier(id: string): AchievementTier | undefined {
  return TIER_OF[id];
}

/** The coins an achievement pays (0 for an unknown id). */
export function achievementCoins(id: string): number {
  const tier = TIER_OF[id];
  return tier ? TIER_COINS[tier] : 0;
}

/** The ledger's source for achievement coins (coin_awards.ref is the achievement id; not held to the daily cap). */
export const ACHIEVEMENT_PAY_SOURCE = "achievement";

/**
 * Unlocks from this moment on are paid as they're recorded. Earlier ones (everything
 * unlocked before achievements paid coins) are back pay, paid only when
 * ACHIEVEMENT_BACK_PAY says so.
 */
export const ACHIEVEMENT_PAY_FROM = "2026-12-17T20:00:00.000Z";

/**
 * Back pay for unlocks from before ACHIEVEMENT_PAY_FROM: each GM is paid once, up to `cap`
 * coins (null: in full). In full, as the owner decided (December 17, 2026).
 */
export const ACHIEVEMENT_BACK_PAY: { enabled: boolean; cap: number | null } = { enabled: true, cap: null };

/**
 * What to pay for a GM's unlocks (ids in the order they unlocked), at most `cap` coins in
 * all (null: no limit). The last one paid may be paid less, to land on the cap.
 */
export function backPayPlan(ids: string[], cap: number | null): { id: string; coins: number }[] {
  const plan: { id: string; coins: number }[] = [];
  let left = cap ?? Infinity;
  for (const id of ids) {
    const coins = Math.min(achievementCoins(id), left);
    if (coins <= 0) continue;
    plan.push({ id, coins });
    left -= coins;
    if (left <= 0) break;
  }
  return plan;
}
