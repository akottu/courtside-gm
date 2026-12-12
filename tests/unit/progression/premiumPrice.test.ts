// What a premium cosmetic costs and what it needs first (premiumCost / premiumNeeds,
// src/domain/progression/premiumCosmetics.ts): the server's prices for the shop.
import { test } from "node:test";
import assert from "node:assert/strict";
import { COINS } from "@/domain/progression/coins";
import { achievementById } from "@/domain/progression/achievements";
import {
  COURTS,
  HEADERS,
  ownedTier,
  premiumCost,
  premiumNeeds,
  tierCost,
  tierItem,
} from "@/domain/progression/premiumCosmetics";

const [I, II, III] = COINS.PREMIUM_TIERS;

// ── Happy ────────────────────────────────────────────────────────────

test("a set's ring or color costs tier I's price, and each upgrade its own tier's price", () => {
  assert.equal(premiumCost("ring:dynasty"), I);
  assert.equal(premiumCost("ring:dynasty@2"), II);
  assert.equal(premiumCost("color:voltage@3"), III);
});

test("an upgrade needs the tier right below it; tier I needs nothing", () => {
  assert.equal(premiumNeeds("ring:dynasty"), null);
  assert.equal(premiumNeeds("ring:dynasty@2"), "ring:dynasty");
  assert.equal(premiumNeeds("color:eclipse@3"), "color:eclipse@2");
});

test("a team court and header cost the first price, specials more, the top ones the third", () => {
  assert.equal(premiumCost("court:BOS"), I);
  assert.equal(premiumCost("court:neon"), II);
  assert.equal(premiumCost("court:finals"), III);
  assert.equal(premiumCost("header:LAL"), I);
  assert.equal(premiumCost("header:spotlight"), III);
  assert.equal(Object.values(COURTS).filter((c) => c.team).length, 30);
  // 30 teams, 4 premium, 12 plain bands, 8 practice-kit defaults.
  assert.equal(Object.keys(HEADERS).length, 54);
  assert.equal(premiumCost("header:kit-fog"), null, "a default isn't for sale");
  assert.equal(premiumCost("court:kit-fog"), null);
});

test("a tier's item id and price: I is the bare id, II and III carry @2 and @3", () => {
  assert.deepEqual(
    [1, 2, 3].map((t) => tierItem("color", "glacier", t as 1 | 2 | 3)),
    ["color:glacier", "color:glacier@2", "color:glacier@3"],
  );
  assert.deepEqual([tierCost(1), tierCost(2), tierCost(3)], [I, II, III]);
  for (const t of [1, 2, 3] as const) assert.equal(premiumCost(tierItem("ring", "eclipse", t)), tierCost(t));
});

test("an earned court is priced like any other, and names a real achievement to earn first", () => {
  assert.equal(premiumCost("court:heat-check"), II);
  assert.equal(premiumCost("court:hall-of-fame"), III);
  const earned = Object.values(COURTS).filter((c) => c.earnedBy);
  assert.equal(earned.length, 4);
  for (const c of earned) assert.ok(achievementById.has(c.earnedBy!), `${c.label}: ${c.earnedBy}`);
});

test("the tier owned is the highest one bought", () => {
  assert.equal(ownedTier("ring", "dynasty", ["ring:dynasty", "ring:dynasty@2"]), 2);
  assert.equal(ownedTier("ring", "dynasty", ["color:dynasty@3"]), 0);
});

test("a court and a header have tiers II and III too, each at its own price and needing the one below", () => {
  assert.deepEqual(
    [premiumCost("court:BOS@2"), premiumCost("court:BOS@3"), premiumNeeds("court:BOS@3")],
    [I * COINS.TIER_PRICE_STEPS[1], I * COINS.TIER_PRICE_STEPS[2], "court:BOS@2"],
  );
  assert.equal(premiumCost("header:spotlight@3"), Math.min(III * COINS.TIER_PRICE_STEPS[2], COINS.TIER_PRICE_CAP));
  assert.equal(premiumNeeds("header:aurora@2"), "header:aurora");
});

// ── Sad ──────────────────────────────────────────────────────────────

test("an achievement ring or color, a jersey or a pool isn't premium", () => {
  for (const id of ["ring:gold", "color:ATL", "jersey:1", "mode:snake-draft"]) assert.equal(premiumCost(id), null, id);
});

// ── Invalid ──────────────────────────────────────────────────────────

test("unknown sets, courts and headers, and a tier past III or written @1, have no price", () => {
  for (const id of ["ring:nope", "court:nowhere", "header:nope", "ring:dynasty@4", "ring:dynasty@1", ""]) {
    assert.equal(premiumCost(id), null, id);
    assert.equal(premiumNeeds(id), null, id);
  }
});
