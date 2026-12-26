// What achievements pay: each tier's coins, back pay up to a cap, and which purchases need an achievement.
import { test } from "node:test";
import assert from "node:assert/strict";
import { COINS } from "@/domain/progression/coins";
import { achievementCoins, achievementTier, backPayPlan } from "@/domain/progression/achievementTiers";
import { purchaseNeedsAchievement } from "@/domain/progression/achievements";

// From src/content/achievementTiers.json: one of each tier.
const BRONZE = "won-1";
const SILVER = "all-90-win-sweep";
const PLATINUM = "all-achievements";

test("each achievement has its tier from the tier file; an unknown id has none", () => {
  assert.deepEqual([BRONZE, SILVER, PLATINUM].map(achievementTier), ["bronze", "silver", "platinum"]);
  assert.equal(achievementTier("no-such-achievement"), undefined);
});

test("each achievement pays its tier's coins; an unknown id pays nothing", () => {
  assert.equal(achievementCoins(BRONZE), COINS.ACHIEVEMENT_BRONZE);
  assert.equal(achievementCoins(SILVER), COINS.ACHIEVEMENT_SILVER);
  assert.equal(achievementCoins(PLATINUM), COINS.ACHIEVEMENT_PLATINUM);
  assert.equal(achievementCoins("no-such-achievement"), 0);
});

test("back pay pays each unlock in order, in full without a cap", () => {
  assert.deepEqual(backPayPlan([BRONZE, SILVER, PLATINUM], null), [
    { id: BRONZE, coins: COINS.ACHIEVEMENT_BRONZE },
    { id: SILVER, coins: COINS.ACHIEVEMENT_SILVER },
    { id: PLATINUM, coins: COINS.ACHIEVEMENT_PLATINUM },
  ]);
});

test("with a cap, back pay stops at it: the last one paid is cut to land on the cap, the rest aren't paid", () => {
  const cap = COINS.ACHIEVEMENT_BRONZE + 40;
  const plan = backPayPlan([BRONZE, SILVER, PLATINUM, "no-such-achievement"], cap);
  assert.deepEqual(plan, [
    { id: BRONZE, coins: COINS.ACHIEVEMENT_BRONZE },
    { id: SILVER, coins: 40 },
  ]);
  assert.equal(
    plan.reduce((s, p) => s + p.coins, 0),
    cap,
  );
});

test("a Premium item unlocked by an achievement needs it; an upgrade, a Premium ring, a team court or a jersey doesn't", () => {
  assert.equal(purchaseNeedsAchievement("court:usa")?.id, "pools-10x10");
  assert.equal(purchaseNeedsAchievement("court:set-dynasty")?.id, "won-500");
  assert.equal(purchaseNeedsAchievement("header:dynasty"), undefined, "Premium banners are just bought");
  assert.equal(purchaseNeedsAchievement("ring:dynasty"), undefined, "Premium rings are just bought");
  assert.equal(purchaseNeedsAchievement("court:usa@2"), undefined, "an upgrade needs the item itself");
  assert.equal(purchaseNeedsAchievement("court:BOS"), undefined);
  assert.equal(purchaseNeedsAchievement("jersey:1"), undefined);
  assert.equal(purchaseNeedsAchievement("nonsense"), undefined);
});
