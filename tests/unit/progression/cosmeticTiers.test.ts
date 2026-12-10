// Every cosmetic's tiers (src/domain/progression/cosmeticTiers.ts): what II and III cost, which tier an
// upgrade needs first, the tier owned and worn, and the effects each tier adds.
import { test } from "node:test";
import assert from "node:assert/strict";
import { COINS } from "@/domain/progression/coins";
import {
  bestTier,
  COURT_EFFECTS,
  HEADER_EFFECTS,
  ownedTier,
  parseTierItem,
  RING_EFFECTS,
  splitTier,
  tierEffects,
  tierItem,
  tierNeeds,
  tierPrice,
  withTier,
} from "@/domain/progression/cosmeticTiers";

const [, TWO, THREE] = COINS.TIER_PRICE_STEPS;

// ── Happy ────────────────────────────────────────────────────────────

test("tier I costs its own price; II and III cost it times their step, rounded to 50", () => {
  assert.deepEqual(
    [tierPrice(150, 1), tierPrice(150, 2), tierPrice(150, 3)],
    [150, Math.round((150 * TWO) / 50) * 50, Math.round((150 * THREE) / 50) * 50],
  );
  assert.deepEqual([tierPrice(2000, 2), tierPrice(2000, 3)], [2000 * TWO, 2000 * THREE]);
});

test("no tier costs more than the cap", () => {
  assert.equal(tierPrice(10_000, 3), COINS.TIER_PRICE_CAP);
  assert.ok(10_000 * THREE > COINS.TIER_PRICE_CAP);
});

test("an item's tier ids: I is the bare id, II and III carry @2 and @3, and read back", () => {
  const ids = ([1, 2, 3] as const).map((t) => tierItem("jersey", "23", t));
  assert.deepEqual(ids, ["jersey:23", "jersey:23@2", "jersey:23@3"]);
  assert.deepEqual(parseTierItem("court:BOS@3"), { slot: "court", key: "BOS", tier: 3 });
  assert.deepEqual(parseTierItem("ring:rose_gold"), { slot: "ring", key: "rose_gold", tier: 1 });
});

test("an upgrade needs the tier right below it, in every slot", () => {
  assert.equal(tierNeeds("jersey:23@2"), "jersey:23");
  assert.equal(tierNeeds("color:ATL@3"), "color:ATL@2");
  assert.equal(tierNeeds("header:LAL@2"), "header:LAL");
});

test("the tier owned is the highest bought, and the one worn on picking an item is that one", () => {
  const owned = ["ring:gold", "ring:gold@2", "color:ATL"];
  assert.deepEqual([ownedTier("ring", "gold", owned), ownedTier("color", "ATL", owned)], [2, 1]);
  assert.deepEqual([bestTier("ring", "gold", owned), bestTier("color", "ATL", owned)], [2, undefined]);
});

test("each tier adds the next effect on the slot's ladder", () => {
  assert.deepEqual(Array.from(tierEffects(RING_EFFECTS, [], 1)), []);
  assert.deepEqual(Array.from(tierEffects(RING_EFFECTS, [], 2)), ["spin"]);
  assert.deepEqual(Array.from(tierEffects(RING_EFFECTS, [], 3)), ["spin", "glow"]);
});

test("an item that already does something at tier I gets the next thing on the ladder instead", () => {
  // A drifting header (Aurora): II adds the sweep, III the glow.
  assert.deepEqual(Array.from(tierEffects(HEADER_EFFECTS, ["flow"], 2)).sort(), ["flow", "sweep"]);
  assert.deepEqual(Array.from(tierEffects(HEADER_EFFECTS, ["flow"], 3)).sort(), ["flow", "glow", "sweep"]);
  // Glowing lines (Neon): II adds the shimmer, III the pulse.
  assert.deepEqual(Array.from(tierEffects(COURT_EFFECTS, ["glow"], 3)).sort(), ["glow", "pulse", "shimmer"]);
});

test("a worn court or header and its tier travel as one value and split back", () => {
  assert.deepEqual(
    [withTier("BOS", 3), withTier("BOS", undefined), withTier(undefined, 2)],
    ["BOS@3", "BOS", undefined],
  );
  assert.deepEqual(splitTier("BOS@3"), { id: "BOS", tier: 3 });
  assert.deepEqual(splitTier("aurora"), { id: "aurora", tier: 1 });
  assert.deepEqual(splitTier(null), { id: undefined, tier: 1 });
});

// ── Sad ──────────────────────────────────────────────────────────────

test("tier I needs nothing, and nothing owned is tier 0", () => {
  assert.equal(tierNeeds("ring:gold"), null);
  assert.equal(ownedTier("ring", "gold", ["ring:silver@3", "color:gold"]), 0);
});

// ── Invalid ──────────────────────────────────────────────────────────

test("an id that isn't a cosmetic, a tier past III or written @1, isn't a tier item", () => {
  for (const id of [
    "mode:blacktop",
    "pool:modern-day",
    "ring:gold@4",
    "ring:gold@1",
    "ring:",
    "ring:a b",
    "",
    "gold",
  ]) {
    assert.equal(parseTierItem(id), null, id);
    assert.equal(tierNeeds(id), null, id);
  }
});

test("a tier past III, or a malformed one, splits as part of the id at tier I", () => {
  assert.deepEqual(splitTier("BOS@4"), { id: "BOS@4", tier: 1 });
});
