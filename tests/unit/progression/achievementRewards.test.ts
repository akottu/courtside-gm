// What a GM's unlocked achievements let them wear (unlockedRewards): jerseys, name colors and rings.
import { test } from "node:test";
import assert from "node:assert/strict";
import { AVATAR_PLAYERS } from "@/domain/players/jerseyAvatar";
import { unlockedRewards } from "@/domain/progression/achievements";

const LEGEND = AVATAR_PLAYERS[0];

test("a legend achievement gives that player's jersey; a color and a ring achievement give theirs", () => {
  const r = unlockedRewards(new Set([`legend-${LEGEND.id}`, "grand-tour", "down-1-3"]));
  assert.deepEqual(Array.from(r.jerseys), [LEGEND.id]);
  assert.deepEqual(Array.from(r.colors), ["PRISM"]);
  assert.deepEqual(Array.from(r.rings), ["flame"]);
});

test("the unlock map from evaluateAchievements is read by its ids, like a set", () => {
  const r = unlockedRewards(new Map([["down-1-3", "2026-11-01T00:00:00Z"]]));
  assert.deepEqual(Array.from(r.rings), ["flame"]);
});

test("achievements without a reward give nothing to wear", () => {
  const r = unlockedRewards(new Set(["played-1", "won-1", "lose-g1"]));
  assert.deepEqual([r.jerseys.size, r.colors.size, r.rings.size], [0, 0, 0]);
});

test("ids that aren't achievements give nothing to wear", () => {
  const r = unlockedRewards(new Set(["not-an-achievement", "", "legend-99999999"]));
  assert.deepEqual([r.jerseys.size, r.colors.size, r.rings.size], [0, 0, 0]);
});
