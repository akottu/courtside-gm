// Every achievement has a reward tier (src/content/achievementTiers.json), the file names no achievement
// that doesn't exist, and one that unlocks a Premium item is Gold or Platinum.
import { test } from "node:test";
import assert from "node:assert/strict";
import tiers from "@/content/achievementTiers.json";
import { ACHIEVEMENTS, PREMIUM_UNLOCKS } from "@/domain/progression/achievements";
import { ACHIEVEMENT_TIERS, achievementTier } from "@/domain/progression/achievementTiers";

test("every achievement has a tier, and every tier in the file is a real one", () => {
  const missing = ACHIEVEMENTS.filter((a) => !achievementTier(a.id)).map((a) => a.id);
  assert.deepEqual(missing, [], "add these to src/content/achievementTiers.json");
  const bad = Object.entries(tiers as Record<string, string>).filter(
    ([, t]) => !ACHIEVEMENT_TIERS.includes(t as never),
  );
  assert.deepEqual(bad, []);
});

test("the tier file names only achievements that exist", () => {
  const ids = new Set(ACHIEVEMENTS.map((a) => a.id));
  assert.deepEqual(
    Object.keys(tiers).filter((id) => !ids.has(id)),
    [],
  );
});

test("an achievement that unlocks a Premium item is Gold or Platinum", () => {
  const low = PREMIUM_UNLOCKS.map(([id]) => id).filter(
    (id) => !["gold", "platinum"].includes(achievementTier(id) ?? ""),
  );
  assert.deepEqual(Array.from(new Set(low)), []);
});
