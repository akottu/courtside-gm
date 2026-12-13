// The locker's slots (src/domain/progression/lockerSlots.ts): any cosmetic's price at a tier (the server's
// price list), what's worn in each slot at which tier, and the change that wears another tier.
import { test } from "node:test";
import assert from "node:assert/strict";
import { COINS } from "@/domain/progression/coins";
import { NAME_COLORS, parseStyle, RINGS } from "@/domain/progression/cosmetics";
import { BANNER_BLURBS, TIER_BLURBS, tierPrice } from "@/domain/progression/cosmeticTiers";
import {
  cosmeticPrice,
  isGradientItem,
  itemCategory,
  jerseyGroup,
  jerseyGroupOf,
  lockerItems,
  SLOT_CATEGORIES,
  slotTierPatch,
  tierBlurb,
  tierOnePrice,
  unlockHint,
  wornItems,
} from "@/domain/progression/lockerSlots";
import { COURTS, HEADERS, PREMIUM_ITEMS } from "@/domain/progression/premiumCosmetics";

// ── Happy ────────────────────────────────────────────────────────────

test("tier I of each slot: a jersey by its group, the rest by their tab", () => {
  assert.deepEqual(
    [
      tierOnePrice("jersey", "12-lakers-8"),
      tierOnePrice("ring", "blue-solid"),
      tierOnePrice("color", "ATL"),
      tierOnePrice("ring", "dynasty"),
      tierOnePrice("court", "finals"),
      tierOnePrice("header", "band-purple"),
    ],
    [
      COINS.JERSEY_COSTS[jerseyGroup("12-lakers-8")!],
      COINS.SHOP_PRICES.solid,
      COINS.SHOP_PRICES.team,
      COINS.PREMIUM_PRICES[0],
      COINS.PREMIUM_PRICES[0],
      COINS.SHOP_PRICES.solid,
    ],
  );
});

test("a jersey's or a bought ring's upgrades cost tier I's price at their step; Premium has its own ladder", () => {
  assert.equal(cosmeticPrice("ring:blue-split@2"), tierPrice(COINS.SHOP_PRICES.gradient, 2));
  assert.equal(cosmeticPrice("jersey:1@3"), tierPrice(COINS.JERSEY_COSTS.galaxy, 3), "Jordan's Bulls #23 is a Galaxy");
  assert.equal(cosmeticPrice("color:dynasty@3"), COINS.PREMIUM_PRICES[2]);
  assert.equal(cosmeticPrice("jersey:1@5"), tierPrice(COINS.JERSEY_COSTS.galaxy, 5), "a jersey goes to V");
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

// ── The practice kits' defaults and the locker's categories ──────────

test("a default isn't for sale at any tier: everyone has it", () => {
  for (const slot of ["color", "ring", "court", "header"] as const) assert.equal(tierOnePrice(slot, "kit-fog"), null);
  assert.equal(cosmeticPrice("ring:kit-fog@2"), null);
});

test("a kit's slots are worn as defaults, the pinny as the jersey", () => {
  const worn = wornItems(parseStyle('style:{"d":"plum","r":"cherry"}'));
  assert.deepEqual(worn.jersey, {
    slot: "jersey",
    key: "pinny:plum",
    label: "Plum practice jersey",
    tier: 1,
    default: true,
  });
  assert.equal(worn.color?.default, true);
  assert.equal(worn.ring?.default, undefined, "the cherry ring was chosen");
});

test("every item sits in one of its slot's categories, defaults first", () => {
  assert.deepEqual(
    [
      itemCategory("jersey", "pinny:fog"),
      itemCategory("jersey", "1"),
      itemCategory("color", "kit-fog"),
      itemCategory("color", "DEVOTION"),
      itemCategory("color", "SUNSET"),
      itemCategory("color", "BOS"),
      itemCategory("color", "voltage"),
      itemCategory("ring", "cherry"),
      itemCategory("ring", "galaxy"),
      itemCategory("ring", "BOS"),
      itemCategory("ring", "dynasty"),
      itemCategory("court", "BOS"),
      itemCategory("court", "usa"),
      itemCategory("court", "heat-check"),
      itemCategory("court", "court-ocean"),
      itemCategory("header", "band-blue-fade"),
      itemCategory("header", "LAL"),
      itemCategory("header", "aurora"),
    ],
    [
      "default",
      "galaxy",
      "default",
      "colors",
      "premium",
      "teams",
      "premium",
      "colors",
      "premium",
      "teams",
      "premium",
      "teams",
      "premium",
      "premium",
      "colors",
      "colors",
      "teams",
      "premium",
    ],
  );
  for (const [slot, table] of [
    ["color", NAME_COLORS],
    ["ring", RINGS],
    ["court", COURTS],
    ["header", HEADERS],
  ] as const)
    for (const key of Object.keys(table)) assert.ok(SLOT_CATEGORIES[slot].includes(itemCategory(slot, key)), key);
});

test("jerseys split by their best season: Galaxy 99, Diamond 95 to 98, Platinum the rest, each group one price", () => {
  assert.deepEqual([99, 98, 95, 94, 89].map(jerseyGroupOf), ["galaxy", "diamond", "diamond", "platinum", "platinum"]);
  assert.equal(jerseyGroup("1"), "galaxy");
  assert.equal(tierOnePrice("jersey", "1"), COINS.JERSEY_COSTS.galaxy);
  assert.equal(jerseyGroup("not-a-jersey"), null);
  assert.ok(
    COINS.JERSEY_COSTS.platinum < COINS.JERSEY_COSTS.diamond && COINS.JERSEY_COSTS.diamond < COINS.JERSEY_COSTS.galaxy,
  );
});

test("the special courts are all Premium now (there's no Special tab); a default court has a blank band", () => {
  assert.deepEqual(
    [itemCategory("court", "all-star"), itemCategory("court", "rucker"), itemCategory("court", "gold")],
    ["premium", "premium", "premium"],
  );
  assert.deepEqual(SLOT_CATEGORIES.court, ["default", "colors", "teams", "premium"]);
  assert.deepEqual(COURTS["kit-fog"].apron, { color: COURTS["kit-fog"].paint, text: "" });
});

test("every team court has a solid lane and its city on the band", () => {
  for (const c of Object.values(COURTS).filter((c) => c.team)) {
    assert.equal(c.paintStyle, "solid", c.label);
    assert.ok(c.apron && /^[A-Z. ]+$/.test(c.apron.text), `${c.label}: ${c.apron?.text}`);
  }
  assert.equal(COURTS.LAL.apron?.text, "LOS ANGELES");
});

// ── A locked tile's hint (unlockHint) ────────────────────────────────

test("a locked tile's hint is what to do: the achievement's first sentence, not what it unlocks", () => {
  assert.equal(unlockHint("Play 150 total games. Unlocks the prism ring."), "Play 150 total games.");
  assert.equal(
    unlockHint("Win a series after trailing 1-3! Unlocks the flame ring."),
    "Win a series after trailing 1-3!",
  );
});

test("a description of one sentence, or with no stop at all, is its own hint", () => {
  assert.equal(unlockHint("Sweep 10 series."), "Sweep 10 series.");
  assert.equal(unlockHint("Win with a 99"), "Win with a 99");
});

test("an empty description gives an empty hint", () => {
  assert.equal(unlockHint(""), "");
});

// ── The locker's grids (lockerItems) ─────────────────────────────────

test("names and rings in Colors come a grid per color family, red first, each its solid then its gradients", () => {
  const rings = lockerItems("ring", "colors");
  assert.deepEqual(rings[0].slice(0, 3), ["red-solid", "red-pastel", "ruby"], "Ruby is Red Deep now");
  assert.ok(rings[0].slice(1).every((id) => isGradientItem("ring", id)));
  assert.deepEqual(lockerItems("color", "colors")[0], ["HOTRED", "BLAZE"]);
  assert.deepEqual(
    lockerItems("color", "colors").map((g) => g[0]),
    ["HOTRED", "TANGERINE", "LEMON", "TOXIC", "SPLASH", "SKY", "VIOLET", "DEVOTION"],
  );
});

test("courts' and banners' Colors come as one grid of families, each its solid then its gradients; Premium is one grid, easiest to earn first", () => {
  const courts = lockerItems("court", "colors");
  assert.equal(courts.length, 1);
  assert.deepEqual(courts[0].slice(0, 4), ["court-red", "court-ember", "court-orange", "court-sunset"]);
  assert.deepEqual(
    courts[0].map((id) => isGradientItem("court", id)),
    courts[0].map((_, i) => i % 2 === 1),
    "solid, gradient, solid, gradient...",
  );
  const banners = lockerItems("header", "colors");
  assert.equal(banners.length, 1);
  assert.deepEqual(banners[0].slice(0, 4), ["band-red", "band-red-fade", "band-red-orange", "band-orange"]);
  assert.deepEqual(
    banners[0].slice(0, 27).map((id) => isGradientItem("header", id)),
    banners[0].slice(0, 27).map((_, i) => i % 3 !== 0),
    "each family: its solid, its fade, its blend into the next",
  );
  assert.deepEqual(banners[0].slice(27), ["band-black", "band-black-fade"]);
  assert.deepEqual(lockerItems("court", "premium"), [[...PREMIUM_ITEMS.court]]);
  assert.equal(lockerItems("court", "premium")[0].at(-1), "marble", "the hardest to earn is last");
});

test("Teams is one grid in the teams' order, and Default is the practice kits", () => {
  const [teams] = lockerItems("header", "teams");
  assert.equal(teams.length, 40);
  assert.ok(teams.every((id) => itemCategory("header", id) === "teams"));
  assert.ok(lockerItems("color", "default")[0].every((id) => itemCategory("color", id) === "default"));
});

test("a category a slot doesn't have gives no grids", () => {
  assert.deepEqual(lockerItems("ring", "galaxy"), []);
});

test("a banner's tier blurb is its kind's: a team's, a solid's or a gradient's; a story court's is its story", () => {
  assert.deepEqual(
    [
      tierBlurb("header", "LAL", 3),
      tierBlurb("header", "band-red", 5),
      tierBlurb("header", "band-red-fade", 2),
      tierBlurb("court", "heat-check", 3),
      tierBlurb("court", "LAL", 3),
    ],
    [
      BANNER_BLURBS.team[3],
      BANNER_BLURBS.solid[5],
      BANNER_BLURBS.gradient[2],
      "its story, act one",
      TIER_BLURBS.court[3],
    ],
  );
});

test("a banner nobody knows gets the gradients' blurb rather than failing", () => {
  assert.equal(tierBlurb("header", "nope", 4), BANNER_BLURBS.gradient[4]);
});
