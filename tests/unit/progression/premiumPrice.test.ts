// What a cosmetic costs in the shop and what an upgrade needs first (cosmeticPrice, lockerSlots.ts; tierNeeds,
// cosmeticTiers.ts): one rule for every slot, the server's price list. Colors: a solid 500, a gradient of one
// color family 1,000; Teams 2,500; Premium 10,000 up to 100,000; II to V of the others at 2, 4, 10 and 20 times I.
import { test } from "node:test";
import assert from "node:assert/strict";
import { COINS } from "@/domain/progression/coins";
import { tierNeeds, tierPrice } from "@/domain/progression/cosmeticTiers";
import { cosmeticPrice } from "@/domain/progression/lockerSlots";
import { bannerKind } from "@/domain/progression/cosmeticMixes";
import { isPremiumItem, PREMIUM_ITEMS, PREMIUM_SETS, setItem, tierItem } from "@/domain/progression/premiumCosmetics";

const { solid, gradient, team } = COINS.SHOP_PRICES;
const prices = (slot: "color" | "ring" | "court" | "header", key: string) =>
  ([1, 2, 3, 4, 5] as const).map((t) => cosmeticPrice(tierItem(slot, key, t)));

// ── Happy ────────────────────────────────────────────────────────────

test("a solid color costs 500 in every slot, a one-family gradient 1,000, a team's 2,500, a style to build in its own", () => {
  assert.deepEqual(
    [
      cosmeticPrice("color:SKY"),
      cosmeticPrice("ring:red-solid"),
      cosmeticPrice("court:court-red"),
      cosmeticPrice("header:band-blue"),
    ],
    [solid, solid, solid, solid],
  );
  assert.deepEqual([cosmeticPrice("color:ROYAL"), cosmeticPrice("ring:blue-swirl")], [gradient, gradient]);
  assert.deepEqual(
    [
      cosmeticPrice("header:mix-blend"),
      cosmeticPrice("header:mix-stripes"),
      cosmeticPrice("court:mix-checker"),
      cosmeticPrice("court:mix-fade@2"),
    ],
    [
      COINS.MIX_PRICES.header.blend,
      COINS.MIX_PRICES.header.stripes,
      COINS.MIX_PRICES.court.checker,
      tierPrice(COINS.MIX_PRICES.court.fade, 2),
    ],
  );
  assert.deepEqual(
    [cosmeticPrice("color:ATL"), cosmeticPrice("ring:LAL"), cosmeticPrice("court:BOS"), cosmeticPrice("header:SEA")],
    [team, team, team, team],
    "a retro team costs what a franchise does",
  );
});

test("Colors and Teams upgrades cost tier I times 2, 4, 10 and 20", () => {
  assert.deepEqual(prices("ring", "red-solid"), [500, 1000, 2000, 5000, 10_000]);
  assert.deepEqual(prices("court", "BOS"), [2500, 5000, 10_000, 25_000, 50_000]);
});

test("every Premium item, in every slot, is on the same ladder: 10,000 up to 100,000", () => {
  for (const [slot, keys] of Object.entries(PREMIUM_ITEMS) as [keyof typeof PREMIUM_ITEMS, readonly string[]][])
    for (const key of keys) assert.deepEqual(prices(slot, key), [...COINS.PREMIUM_PRICES], `${slot}:${key}`);
  assert.deepEqual([...COINS.PREMIUM_PRICES], [10_000, 15_000, 25_000, 50_000, 100_000]);
});

test("a matching ring and name color are two items, each bought on its own", () => {
  assert.equal(cosmeticPrice("ring:dynasty"), COINS.PREMIUM_PRICES[0]);
  assert.equal(cosmeticPrice("color:dynasty"), COINS.PREMIUM_PRICES[0]);
  assert.equal(tierNeeds("color:dynasty@2"), "color:dynasty", "the name color's upgrade needs the name color");
});

test("an upgrade needs the tier right below it; tier I needs nothing", () => {
  assert.deepEqual(
    [tierNeeds("ring:galaxy"), tierNeeds("ring:galaxy@2"), tierNeeds("court:marble@5"), tierNeeds("header:BOS@3")],
    [null, "ring:galaxy", "court:marble@4", "header:BOS@2"],
  );
});

test("the Premium shelf: the sets' names, rings, banners and courts, the story courts and the scene banners", () => {
  assert.deepEqual(
    [
      isPremiumItem("ring", "nebula"),
      isPremiumItem("color", "PRISM"),
      isPremiumItem("color", "GOLD"),
      isPremiumItem("court", "marble"),
      isPremiumItem("header", "band-lava"),
    ],
    [true, true, true, true, true],
  );
  assert.deepEqual(
    [PREMIUM_ITEMS.ring.length, PREMIUM_ITEMS.color.length, PREMIUM_ITEMS.court.length, PREMIUM_ITEMS.header.length],
    [16, 16, 28, 24],
  );
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a one-family gradient, a team's item, a jersey and a practice kit aren't Premium", () => {
  assert.deepEqual(
    [
      isPremiumItem("ring", "blue-swirl"),
      isPremiumItem("court", "BOS"),
      isPremiumItem("header", "mix-fade"),
      isPremiumItem("jersey", "12"),
      isPremiumItem("header", "kit-fog"),
    ],
    [false, false, false, false, false],
  );
});

test("a practice kit's default and the dropped Neon court aren't for sale", () => {
  assert.deepEqual(
    [cosmeticPrice("header:kit-fog"), cosmeticPrice("court:kit-fog"), cosmeticPrice("court:neon")],
    [null, null, null],
  );
});

// ── Invalid ──────────────────────────────────────────────────────────

test("unknown items, a tier past V or written @1, and names off the prototype have no price", () => {
  for (const id of [
    "ring:nope",
    "court:nowhere",
    "header:nope",
    "ring:dynasty@6",
    "ring:dynasty@1",
    "",
    "ring:constructor",
  ])
    assert.equal(cosmeticPrice(id), null, id);
  for (const key of ["constructor", "toString"]) assert.equal(isPremiumItem("court", key), false, key);
});

test("a banner's kind: a team's, a solid color's, or a gradient's (gradients, kits, Premium, and unknown ids)", () => {
  assert.deepEqual(["LAL", "band-red", "mix-blend.red.orange", "aurora", "nope"].map(bannerKind), [
    "team",
    "solid",
    "gradient",
    "gradient",
    "gradient",
  ]);
});

test("a set's banner and court are named for it, and are Premium like its name color and ring", () => {
  const set = PREMIUM_SETS.find((s) => s.key === "inferno")!;
  assert.equal(setItem(set), "set-inferno");
  assert.deepEqual(
    [
      isPremiumItem("header", setItem(set)),
      isPremiumItem("court", setItem(set)),
      isPremiumItem("color", set.color),
      isPremiumItem("ring", set.ring),
    ],
    [true, true, true, true],
  );
});
