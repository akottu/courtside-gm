// Every achievement has a reward tier (src/content/achievementTiers.json), and the file names no achievement
// that doesn't exist.
import { test } from "node:test";
import assert from "node:assert/strict";
import tiers from "@/content/achievementTiers.json";
import { ACHIEVEMENTS } from "@/domain/progression/achievements";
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
