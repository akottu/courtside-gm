// The locker's slots (src/domain/progression/lockerSlots.ts): any cosmetic's price at a tier (the server's
// price list), what's worn in each slot at which tier, and the change that wears another tier.
import { test } from "node:test";
import assert from "node:assert/strict";
import { COINS } from "@/domain/progression/coins";
import { NAME_COLORS, RINGS } from "@/domain/progression/cosmetics";
import { tierPrice } from "@/domain/progression/cosmeticTiers";
import { cosmeticPrice, slotTierPatch, tierOnePrice, wornItems } from "@/domain/progression/lockerSlots";
import { COURTS, HEADERS } from "@/domain/progression/premiumCosmetics";

// ── Happy ────────────────────────────────────────────────────────────

test("tier I of each slot costs what it always did", () => {
  assert.deepEqual(
    [
      tierOnePrice("jersey", "12"),
      tierOnePrice("ring", "gold"),
      tierOnePrice("color", "ATL"),
      tierOnePrice("ring", "dynasty"),
      tierOnePrice("court", "finals"),
      tierOnePrice("header", "LAL"),
    ],
    [
      COINS.JERSEY_COST,
      RINGS.gold.cost,
      NAME_COLORS.ATL.cost,
      COINS.PREMIUM_TIERS[0],
      COURTS.finals.cost,
      HEADERS.LAL.cost,
    ],
  );
});

test("an achievement ring's or a jersey's upgrades cost tier I's price at their step", () => {
  assert.equal(cosmeticPrice("ring:bronze@2"), tierPrice(RINGS.bronze.cost, 2));
  assert.equal(cosmeticPrice("jersey:1@3"), tierPrice(COINS.JERSEY_COST, 3));
  assert.equal(cosmeticPrice("color:dynasty@3"), tierPrice(COINS.PREMIUM_TIERS[0], 3));
});

test("each slot shows what's worn and at which tier", () => {
  const worn = wornItems({
    avatar: "jersey:1",
    avatarTier: 3,
    color: "ATL",
    ring: "dynasty",
    ringTier: 2,
    court: "BOS",
    header: "aurora",
    headerTier: 3,
  });
  assert.deepEqual(
    Object.values(worn).map((w) => w && [w.slot, w.key, w.label, w.tier]),
    [
      ["jersey", "1", "Michael Jordan", 3],
      ["color", "ATL", NAME_COLORS.ATL.label, 1],
      ["ring", "dynasty", "Dynasty", 2],
      ["court", "BOS", COURTS.BOS.label, 1],
      ["header", "aurora", HEADERS.aurora.label, 3],
    ],
  );
});

test("wearing another tier changes only that slot's tier; tier I is stored as none", () => {
  assert.deepEqual(slotTierPatch("jersey", 2), { avatarTier: 2 });
  assert.deepEqual(slotTierPatch("court", 3), { courtTier: 3 });
  assert.deepEqual(slotTierPatch("color", 1), { colorTier: undefined });
});

test("another of his jerseys is its own jersey at the jersey price, named with its number", () => {
  assert.equal(tierOnePrice("jersey", "12-lakers-8"), COINS.JERSEY_COST);
  const worn = wornItems({ avatar: "jersey:12:Lakers:8", avatarTier: 2 }).jersey;
  assert.deepEqual([worn?.key, worn?.label, worn?.tier], ["12-lakers-8", "Kobe Bryant #8", 2]);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a photo, initials or nothing chosen leaves a slot empty", () => {
  const worn = wornItems({ avatar: "https://example.com/me.png" });
  assert.deepEqual(Object.values(worn), [null, null, null, null, null]);
  assert.equal(wornItems({ avatar: "none" }).jersey, null);
});

// ── Invalid ──────────────────────────────────────────────────────────

test("unknown items, a jersey not in the locker (no 90+ version), and names off the object's prototype have no price", () => {
  for (const id of [
    "ring:nope@2",
    "jersey:abc",
    "jersey:12-lakers-9",
    "jersey:150",
    "color:toString",
    "court:constructor@2",
    "header:nope",
    "mode:blacktop",
  ])
    assert.equal(cosmeticPrice(id), null, id);
});
