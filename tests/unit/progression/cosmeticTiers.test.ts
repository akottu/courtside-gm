// Every cosmetic's tiers (src/domain/progression/cosmeticTiers.ts): what II to V cost, which tier an
// upgrade needs first, the tier owned and worn, and the effects each tier adds.
import { test } from "node:test";
import assert from "node:assert/strict";
import { COINS } from "@/domain/progression/coins";
import {
  bestTier,
  courtTierShow,
  jerseyFoil,
  jerseySparkles,
  slotTiers,
  bannerTierShow,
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

// ── Happy ────────────────────────────────────────────────────────────

test("tier I costs its own price; II to V cost it times 2, 4, 10 and 20: round numbers, no cap", () => {
  assert.deepEqual(
    ([1, 2, 3, 4, 5] as const).map((t) => tierPrice(500, t)),
    [500, 1000, 2000, 5000, 10_000],
  );
  assert.deepEqual([tierPrice(2500, 4), tierPrice(2500, 5)], [25_000, 50_000]);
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

test("each tier adds the next effect on the slot's ladder, and V the slot's top one", () => {
  assert.deepEqual(
    ([1, 2, 3, 4, 5] as const).map((t) => Array.from(tierEffects(RING_EFFECTS, [], t))),
    [[], ["spin"], ["spin", "glow"], ["spin", "glow", "glints"], ["spin", "glow", "glints", "halo"]],
  );
});

test("an item that already does something at tier I gets the next thing on the ladder instead, and still the top one at V", () => {
  // A ring that already glows: II adds the spin, then glints, V the halo.
  assert.deepEqual(Array.from(tierEffects(RING_EFFECTS, ["glow"], 2)).sort(), ["glow", "spin"]);
  assert.deepEqual(Array.from(tierEffects(RING_EFFECTS, ["glow"], 4)).sort(), ["glints", "glow", "spin"]);
  assert.deepEqual(Array.from(tierEffects(RING_EFFECTS, ["glow"], 5)).sort(), ["glints", "glow", "halo", "spin"]);
});

test("each kind of banner climbs its own ladder, adding each tier's decorations on top of the ones below", () => {
  assert.deepEqual(
    ([1, 2, 3, 4, 5] as const).map((t) => Array.from(bannerTierShow("team", t))),
    [
      [],
      ["slide", "arena"],
      ["slide", "arena", "crowd"],
      ["slide", "arena", "crowd", "flashes"],
      ["slide", "arena", "crowd", "flashes", "spotlight"],
    ],
  );
  assert.deepEqual(Array.from(bannerTierShow("solid", 5)), ["gloss", "edge", "led", "rings", "confetti"]);
  assert.deepEqual(Array.from(bannerTierShow("gradient", 3)), ["sweep", "glitter"]);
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

test("an id that isn't a cosmetic, a tier past its slot's top or written @1, isn't a tier item", () => {
  for (const id of [
    "mode:blacktop",
    "court:BOS@6",
    "jersey:12@6",
    "pool:modern-day",
    "ring:gold@6",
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

test("a tier past V, or a malformed one, splits as part of the id at tier I", () => {
  assert.deepEqual(splitTier("BOS@6"), { id: "BOS@6", tier: 1 });
  assert.deepEqual(splitTier("BOS@1"), { id: "BOS@1", tier: 1 });
});

// ── Jerseys: five tiers ──────────────────────────────────────────────

test("every slot goes to tier V", () => {
  for (const slot of ["jersey", "color", "ring", "court", "header"] as const)
    assert.deepEqual(slotTiers(slot), [1, 2, 3, 4, 5], slot);
  assert.deepEqual(splitTier("BOS@5"), { id: "BOS", tier: 5 });
  assert.deepEqual(parseTierItem("court:BOS@5"), { slot: "court", key: "BOS", tier: 5 });
  assert.deepEqual(parseTierItem("jersey:12@5"), { slot: "jersey", key: "12", tier: 5 });
  assert.equal(tierNeeds("jersey:12@5"), "jersey:12@4");
});

test("a jersey's tiers IV and V cost tier I's price times their step", () => {
  assert.deepEqual(
    [4, 5].map((t) => tierPrice(COINS.JERSEY_COST, t as 4 | 5)),
    [COINS.JERSEY_COST * COINS.TIER_PRICE_STEPS[3], COINS.JERSEY_COST * COINS.TIER_PRICE_STEPS[4]],
  );
});

test("a jersey's sheen at each tier: none, silver, gold, then its group's own from IV", () => {
  const tiers = [1, 2, 3, 4, 5] as const;
  assert.deepEqual(
    tiers.map((t) => jerseyFoil(t, "galaxy")),
    [undefined, "silver", "gold", "prism", "prism"],
  );
  assert.deepEqual(
    [jerseyFoil(4, "diamond"), jerseyFoil(4, "platinum"), jerseyFoil(5, "diamond"), jerseyFoil(5, "platinum")],
    ["diamond", "platinum", "diamond", "platinum"],
  );
});

test("only tier V sparkles", () => {
  assert.deepEqual(([1, 2, 3, 4, 5] as const).map(jerseySparkles), [false, false, false, false, true]);
});

test("a jersey without a known group takes the platinum sheen from IV", () => {
  assert.equal(jerseyFoil(4), "platinum");
});

test("the jersey tier owned and worn reaches V", () => {
  const owned = ["jersey:12", "jersey:12@2", "jersey:12@3", "jersey:12@4", "jersey:12@5"];
  assert.equal(ownedTier("jersey", "12", owned), 5);
  assert.equal(bestTier("jersey", "12", owned), 5);
});

// ── A court's tiers (courtTierShow) ─────────────────────────────────

test("a court with a story: spotlights from tier II, then its story an act at a time from III to V", () => {
  assert.deepEqual(
    ([1, 2, 3, 4, 5] as const).map((t) => {
      const { effects, acts } = courtTierShow(true, [], t);
      return [effects.has("spotlight"), acts];
    }),
    [
      [false, 0],
      [true, 0],
      [true, 1],
      [true, 2],
      [true, 3],
    ],
  );
  assert.ok(courtTierShow(true, ["glow"], 1).effects.has("glow"), "it keeps what it does at tier I");
});

test("a court without a story adds each tier's effects on top of the ones below and tells no story", () => {
  assert.deepEqual(
    ([1, 2, 3, 4, 5] as const).map((t) => Array.from(courtTierShow(false, [], t).effects)),
    [
      [],
      ["mirror", "cityGlow"],
      ["mirror", "cityGlow", "led"],
      ["mirror", "cityGlow", "led", "pulse"],
      ["mirror", "cityGlow", "led", "pulse", "spotlight", "confetti"],
    ],
  );
  assert.equal(courtTierShow(false, [], 5).acts, 0);
  assert.ok(courtTierShow(false, ["shimmer"], 3).effects.has("shimmer"), "it keeps what it does at tier I");
});

test("a story court at tier I shows nothing extra", () => {
  assert.deepEqual(courtTierShow(true, [], 1), { effects: new Set(), acts: 0 });
});
