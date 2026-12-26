// What a cosmetic costs in the shop and what an upgrade needs first (cosmeticPrice, lockerSlots.ts; tierNeeds,
// cosmeticTiers.ts): the server's price list. Names, rings and banners by kind, a gentle ramp a tier at a time (a
// solid 1,000 to 3,000, a team's 2,500 to 7,500, a Premium one 10,000 to 30,000). Courts by tab: Colors a solid 500;
// Teams 2,500; Premium 10,000 up to 100,000; II to V at 2, 4, 10 and 20 times I.
import { test } from "node:test";
import assert from "node:assert/strict";
import { COINS } from "@/domain/progression/coins";
import { tierNeeds, tierPrice } from "@/domain/progression/cosmeticTiers";
import { cosmeticPrice } from "@/domain/progression/lockerSlots";
import { isPremiumItem, PREMIUM_ITEMS, PREMIUM_SETS, setItem, tierItem } from "@/domain/progression/premiumCosmetics";

const { solid, team } = COINS.SHOP_PRICES;
const prices = (slot: "color" | "ring" | "court" | "header", key: string) =>
  ([1, 2, 3, 4, 5] as const).map((t) => cosmeticPrice(tierItem(slot, key, t)));

// ── Happy ────────────────────────────────────────────────────────────

test("a name's five tiers climb gently by kind: 10,000 for a solid, 25,000 for a team's, 100,000 for a Premium name", () => {
  assert.deepEqual(prices("color", "SKY"), [1000, 1500, 2000, 2500, 3000]);
  assert.deepEqual(prices("color", "ATL"), [2500, 3750, 5000, 6250, 7500], "a retro team costs what a franchise does");
  assert.deepEqual(prices("color", "KEN"), [2500, 3750, 5000, 6250, 7500]);
  assert.deepEqual(prices("color", "inferno"), [10_000, 15_000, 20_000, 25_000, 30_000]);
  const total = (key: string) => prices("color", key).reduce((a, b) => a! + b!, 0);
  assert.deepEqual([total("SKY"), total("ATL"), total("inferno")], [10_000, 25_000, 100_000]);
});

test("a ring's five tiers climb the same gentle ramp by kind: 10,000 for a solid, 25,000 for a team's, 100,000 for a Premium ring", () => {
  assert.deepEqual(prices("ring", "SKY"), [1000, 1500, 2000, 2500, 3000]);
  assert.deepEqual(prices("ring", "ATL"), [2500, 3750, 5000, 6250, 7500], "a retro team costs what a franchise does");
  assert.deepEqual(prices("ring", "LAL"), [2500, 3750, 5000, 6250, 7500]);
  assert.deepEqual(prices("ring", "inferno"), [10_000, 15_000, 20_000, 25_000, 30_000]);
  const total = (key: string) => prices("ring", key).reduce((a, b) => a! + b!, 0);
  assert.deepEqual([total("SKY"), total("ATL"), total("inferno")], [10_000, 25_000, 100_000]);
});

test("a banner's five tiers climb the same gentle ramp by kind: 10,000 for a solid, 25,000 for a team's, 100,000 for a Premium one", () => {
  assert.deepEqual(prices("header", "SKY"), [1000, 1500, 2000, 2500, 3000]);
  assert.deepEqual(prices("header", "SEA"), [2500, 3750, 5000, 6250, 7500]);
  assert.deepEqual(prices("header", "inferno"), [10_000, 15_000, 20_000, 25_000, 30_000]);
});

test("a court in a solid color costs 500, a team's 2,500, a style to build in its own", () => {
  assert.deepEqual([cosmeticPrice("court:court-red")], [solid]);
  assert.deepEqual(
    [cosmeticPrice("court:mix-checker"), cosmeticPrice("court:mix-fade@2")],
    [COINS.MIX_PRICES.court.checker, tierPrice(COINS.MIX_PRICES.court.fade, 2)],
  );
  assert.deepEqual([cosmeticPrice("court:BOS")], [team]);
});

test("Colors and Teams court upgrades cost tier I times 2, 4, 10 and 20", () => {
  assert.deepEqual(prices("court", "court-blue"), [500, 1000, 2000, 5000, 10_000]);
  assert.deepEqual(prices("court", "BOS"), [2500, 5000, 10_000, 25_000, 50_000]);
});

test("every Premium court is on one ladder, 10,000 up to 100,000; Premium names, rings and banners on their ramp", () => {
  for (const key of PREMIUM_ITEMS.court) assert.deepEqual(prices("court", key), [...COINS.PREMIUM_PRICES], key);
  for (const key of PREMIUM_ITEMS.header)
    assert.deepEqual(prices("header", key), [...COINS.BANNER_PRICES.premium], key);
  for (const key of PREMIUM_ITEMS.color) assert.deepEqual(prices("color", key), [...COINS.NAME_PRICES.premium], key);
  for (const key of PREMIUM_ITEMS.ring) assert.deepEqual(prices("ring", key), [...COINS.RING_PRICES.premium], key);
  assert.deepEqual([...COINS.PREMIUM_PRICES], [10_000, 15_000, 25_000, 50_000, 100_000]);
});

test("a matching ring and name color are two items, each bought on its own", () => {
  assert.equal(cosmeticPrice("ring:dynasty"), COINS.RING_PRICES.premium[0]);
  assert.equal(cosmeticPrice("color:dynasty"), COINS.NAME_PRICES.premium[0]);
  assert.equal(tierNeeds("color:dynasty@2"), "color:dynasty", "the name color's upgrade needs the name color");
});

test("an upgrade needs the tier right below it; tier I needs nothing", () => {
  assert.deepEqual(
    [tierNeeds("ring:prism"), tierNeeds("ring:prism@2"), tierNeeds("court:marble@5"), tierNeeds("header:BOS@3")],
    [null, "ring:prism", "court:marble@4", "header:BOS@2"],
  );
});

test("the Premium shelf: the Premium names, rings and banners, the sets' courts and the story courts", () => {
  assert.deepEqual(
    [
      isPremiumItem("ring", "fireice"),
      isPremiumItem("color", "PRISM"),
      isPremiumItem("color", "fireice"),
      isPremiumItem("court", "marble"),
      isPremiumItem("header", "fireice"),
    ],
    [true, true, true, true, true],
  );
  assert.deepEqual(
    [PREMIUM_ITEMS.ring.length, PREMIUM_ITEMS.color.length, PREMIUM_ITEMS.court.length, PREMIUM_ITEMS.header.length],
    [16, 16, 28, 16],
  );
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a one-family gradient, a team's item, a solid ring, a jersey, a practice kit and a retired Premium name aren't Premium", () => {
  assert.deepEqual(
    [
      isPremiumItem("color", "GOLD"),
      isPremiumItem("color", "LAL"),
      isPremiumItem("ring", "SKY"),
      isPremiumItem("court", "BOS"),
      isPremiumItem("header", "SKY"),
      isPremiumItem("jersey", "12"),
      isPremiumItem("header", "kit-fog"),
    ],
    [false, false, false, false, false, false, false],
  );
});

test("a practice kit's default, the dropped Neon court and the retired name colors, rings and banners aren't for sale", () => {
  assert.deepEqual(
    [cosmeticPrice("header:kit-fog"), cosmeticPrice("court:kit-fog"), cosmeticPrice("court:neon")],
    [null, null, null],
  );
  for (const id of [
    "color:kit-fog",
    "color:BLAZE",
    "color:ROSE@2",
    "color:voltage",
    "color:GOLD@3",
    "ring:kit-fog",
    "ring:red-solid",
    "ring:cherry@2",
    "ring:voltage",
    "ring:championship@3",
    "header:band-blue",
    "header:mix-blend",
    "header:set-inferno",
    "header:band-lava@2",
    "header:arena",
    "header:spotlight",
  ])
    assert.equal(cosmeticPrice(id), null, id);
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
    "color:toString",
    "color:SKY@6",
  ])
    assert.equal(cosmeticPrice(id), null, id);
  for (const key of ["constructor", "toString"]) assert.equal(isPremiumItem("court", key), false, key);
});

test("a set's court is named for it and is Premium; it has no banner of its own any more", () => {
  const set = PREMIUM_SETS.find((s) => s.key === "inferno")!;
  assert.equal(setItem(set), "set-inferno");
  assert.deepEqual([isPremiumItem("court", setItem(set)), isPremiumItem("header", setItem(set))], [true, false]);
});
