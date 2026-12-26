// What a GM's unlocked achievements let them wear (unlockedRewards): jerseys and Premium courts and banners (every
// name color and ring is just bought).
import { test } from "node:test";
import assert from "node:assert/strict";
import { AVATAR_PLAYERS } from "@/domain/players/jerseyAvatar";
import { premiumUnlock, unlockedRewards } from "@/domain/progression/achievements";

const LEGEND = AVATAR_PLAYERS[0];

test("a legend achievement gives that player's jersey; a Premium one its court or banner (never a name color or ring)", () => {
  const r = unlockedRewards(new Set([`legend-${LEGEND.id}`, "grand-tour", "won-750", "sweeps-40"]));
  assert.deepEqual(Array.from(r.jerseys), [LEGEND.id]);
  assert.deepEqual(Array.from(r.colors), []);
  assert.deepEqual(Array.from(r.rings), []);
  assert.deepEqual(Array.from(r.courts).sort(), ["finals", "set-prism"]);
  assert.deepEqual(Array.from(r.headers).sort(), ["band-lava", "set-prism"]);
});

test("a Premium set's banner and court both come from its one achievement", () => {
  const r = unlockedRewards(new Set(["won-1000"]));
  assert.deepEqual(
    [Array.from(r.colors), Array.from(r.rings), Array.from(r.headers), Array.from(r.courts)],
    [[], [], ["set-gold"], ["set-gold"]],
  );
});

test("the unlock map from evaluateAchievements is read by its ids, like a set", () => {
  const r = unlockedRewards(new Map([["chem-full", "2026-11-01T00:00:00Z"]]));
  assert.deepEqual(Array.from(r.courts), ["set-spirit"]);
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

test("a Premium item names the achievement that unlocks it; a set's two items name the same one", () => {
  assert.deepEqual(
    [
      premiumUnlock("header", "set-dynasty")?.id,
      premiumUnlock("court", "set-dynasty")?.id,
      premiumUnlock("court", "marble")?.id,
    ],
    ["won-500", "won-500", "ch-weeks-40"],
  );
});

test("a Premium name color or ring is just bought: no achievement unlocks it", () => {
  for (const key of ["dynasty", "inferno", "fireice"]) {
    assert.equal(premiumUnlock("color", key), undefined, key);
    assert.equal(premiumUnlock("ring", key), undefined, key);
  }
});

test("an item that's just bought, or the same key in another slot, has no unlock", () => {
  assert.equal(premiumUnlock("ring", "SKY"), undefined);
  assert.equal(premiumUnlock("court", "BOS"), undefined);
  assert.equal(premiumUnlock("header", "dynasty"), undefined, "the Dynasty banner is set-dynasty");
});

test("an unknown key or a name off the prototype has no unlock", () => {
  for (const key of ["nope", "", "constructor"]) assert.equal(premiumUnlock("ring", key), undefined, key);
});
