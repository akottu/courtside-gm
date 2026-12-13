// What a GM's unlocked achievements let them wear (unlockedRewards): jerseys, name colors and rings.
import { test } from "node:test";
import assert from "node:assert/strict";
import { AVATAR_PLAYERS } from "@/domain/players/jerseyAvatar";
import { premiumUnlock, unlockedRewards } from "@/domain/progression/achievements";

const LEGEND = AVATAR_PLAYERS[0];

test("a legend achievement gives that player's jersey; a Premium one its name color, ring, court or banner", () => {
  const r = unlockedRewards(new Set([`legend-${LEGEND.id}`, "grand-tour", "streak-15", "won-500", "sweeps-40"]));
  assert.deepEqual(Array.from(r.jerseys), [LEGEND.id]);
  assert.deepEqual(Array.from(r.colors).sort(), ["GOLD", "PRISM"]);
  assert.deepEqual(Array.from(r.rings), ["flame"]);
  assert.deepEqual(Array.from(r.courts), ["finals"]);
  assert.deepEqual(Array.from(r.headers), ["band-lava"]);
});

test("a matching ring and name color come from the same achievement, as two items", () => {
  const r = unlockedRewards(new Set(["won-1000"]));
  assert.deepEqual([Array.from(r.rings), Array.from(r.colors)], [["dynasty"], ["dynasty"]]);
});

test("the unlock map from evaluateAchievements is read by its ids, like a set", () => {
  const r = unlockedRewards(new Map([["streak-15", "2026-11-01T00:00:00Z"]]));
  assert.deepEqual(Array.from(r.rings), ["flame"]);
});

test("an achievement whose old reward is now just bought gives nothing to wear", () => {
  const r = unlockedRewards(new Set(["down-1-3"]));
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

// ── Which achievement unlocks a Premium item (premiumUnlock) ─────────

test("a Premium item names the achievement that unlocks it; a matching ring and name color name the same one", () => {
  assert.deepEqual(
    [premiumUnlock("ring", "dynasty")?.id, premiumUnlock("color", "dynasty")?.id, premiumUnlock("court", "marble")?.id],
    ["won-1000", "won-1000", "ch-weeks-40"],
  );
});

test("an item that's just bought, or the same key in another slot, has no unlock", () => {
  assert.equal(premiumUnlock("ring", "solid-red"), undefined);
  assert.equal(premiumUnlock("court", "BOS"), undefined);
  assert.equal(premiumUnlock("header", "dynasty"), undefined, "Dynasty is a ring and a name color, not a banner");
});

test("an unknown key or a name off the prototype has no unlock", () => {
  for (const key of ["nope", "", "constructor"]) assert.equal(premiumUnlock("ring", key), undefined, key);
});
