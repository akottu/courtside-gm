// What a GM's unlocked achievements let them wear (unlockedRewards): jerseys only (every name color, ring, court and
// banner is just bought).
import { test } from "node:test";
import assert from "node:assert/strict";
import { AVATAR_PLAYERS } from "@/domain/players/jerseyAvatar";
import { unlockedRewards } from "@/domain/progression/achievements";

const LEGEND = AVATAR_PLAYERS[0];

test("a legend achievement gives that player's jersey; the old Premium court achievements give nothing to wear", () => {
  const r = unlockedRewards(new Set([`legend-${LEGEND.id}`, "grand-tour", "won-750", "sweeps-40", "won-1000"]));
  assert.deepEqual(Array.from(r.jerseys), [LEGEND.id]);
  assert.deepEqual([r.colors.size, r.rings.size, r.courts.size, r.headers.size], [0, 0, 0, 0]);
});

test("the unlock map from evaluateAchievements is read by its ids, like a set", () => {
  const r = unlockedRewards(new Map([[`legend-${LEGEND.id}`, "2026-11-01T00:00:00Z"]]));
  assert.deepEqual(Array.from(r.jerseys), [LEGEND.id]);
});

test("an achievement whose old reward is now just bought gives nothing to wear", () => {
  const r = unlockedRewards(new Set(["down-1-3", "chem-full"]));
  assert.deepEqual([r.colors.size, r.rings.size, r.courts.size, r.headers.size], [0, 0, 0, 0]);
});

test("achievements without a reward give nothing to wear", () => {
  const r = unlockedRewards(new Set(["played-1", "won-1", "lose-g1"]));
  assert.deepEqual([r.jerseys.size, r.colors.size, r.rings.size], [0, 0, 0]);
});

test("ids that aren't achievements give nothing to wear", () => {
  const r = unlockedRewards(new Set(["not-an-achievement", "", "legend-99999999"]));
  assert.deepEqual([r.jerseys.size, r.colors.size, r.rings.size], [0, 0, 0]);
});
