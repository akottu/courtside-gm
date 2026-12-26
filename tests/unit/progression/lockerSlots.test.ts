// The locker's slots (src/domain/progression/lockerSlots.ts): any cosmetic's price at a tier (the server's
// price list), what's worn in each slot at which tier, and the change that wears another tier.
import { test } from "node:test";
import assert from "node:assert/strict";
import { COINS } from "@/domain/progression/coins";
import { NAME_COLORS, parseStyle, RINGS } from "@/domain/progression/cosmetics";
import { BANNER_BLURBS, TIER_BLURBS, tierPrice } from "@/domain/progression/cosmeticTiers";
import {
  cosmeticPrice,
  emptyHooks,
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
import { BANNER_SCENES, COURTS, HEADERS, PREMIUM_ITEMS } from "@/domain/progression/premiumCosmetics";
import { NAME_TIER_BLURBS } from "@/domain/progression/nameColors";
import { RING_TIER_BLURBS } from "@/domain/progression/ringStyles";

// ── Happy ────────────────────────────────────────────────────────────

test("tier I of each slot: a jersey by its group, a name or ring by its kind, the rest by their tab", () => {
  assert.deepEqual(
    [
      tierOnePrice("jersey", "12-lakers-8"),
      tierOnePrice("ring", "DEEPBLUE"),
      tierOnePrice("color", "ATL"),
      tierOnePrice("ring", "dynasty"),
      tierOnePrice("court", "finals"),
      tierOnePrice("header", "band-purple"),
    ],
    [
      COINS.JERSEY_COSTS[jerseyGroup("12-lakers-8")!],
      COINS.RING_PRICES.solid[0],
      COINS.NAME_PRICES.team[0],
      COINS.RING_PRICES.premium[0],
      COINS.PREMIUM_PRICES[0],
      COINS.SHOP_PRICES.solid,
    ],
  );
});

test("a jersey's or a court's upgrades cost tier I's price at their step; names, rings and Premium have their own ladders", () => {
  assert.equal(cosmeticPrice("court:BOS@2"), tierPrice(COINS.SHOP_PRICES.team, 2));
  assert.equal(cosmeticPrice("jersey:1@3"), tierPrice(COINS.JERSEY_COSTS.galaxy, 3), "Jordan's Bulls #23 is a Galaxy");
  assert.equal(cosmeticPrice("ring:dynasty@3"), COINS.RING_PRICES.premium[2]);
  assert.equal(cosmeticPrice("ring:BOS@4"), COINS.RING_PRICES.team[3]);
  assert.equal(cosmeticPrice("court:finals@3"), COINS.PREMIUM_PRICES[2]);
  assert.equal(cosmeticPrice("color:dynasty@3"), COINS.NAME_PRICES.premium[2]);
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
  const worn = wornItems(parseStyle('style:{"d":"plum","r":"HOTRED"}'));
  assert.deepEqual(worn.jersey, {
    slot: "jersey",
    key: "pinny:plum",
    label: "Plum practice jersey",
    tier: 1,
    default: true,
  });
  assert.equal(worn.color?.default, true);
  assert.equal(worn.ring?.default, undefined, "the Hot Hand ring was chosen");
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
      itemCategory("color", "fireice"),
      itemCategory("ring", "HOTRED"),
      itemCategory("ring", "fireice"),
      itemCategory("ring", "BOS"),
      itemCategory("ring", "dynasty"),
      itemCategory("court", "BOS"),
      itemCategory("court", "usa"),
      itemCategory("court", "heat-check"),
      itemCategory("court", "court-blue"),
      itemCategory("header", "band-blue"),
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

test("rings in Colors are the names' twelve solids in one grid, filling every row at 4 and 6 columns", () => {
  const rings = lockerItems("ring", "colors");
  assert.deepEqual(rings, lockerItems("color", "colors"));
  assert.ok(rings[0].every((id) => itemCategory("ring", id) === "colors" && !isGradientItem("ring", id)));
  assert.equal(emptyHooks("ringSolid", rings[0].length), 0);
  assert.equal(emptyHooks("ring", lockerItems("ring", "premium")[0].length), 0, "the sixteen Premium rings fill 8s");
});

test("names in Colors are the twelve solids in one grid, red to white, filling every row at 2 and 4 columns", () => {
  const grids = lockerItems("color", "colors");
  assert.deepEqual(grids, [
    [
      "HOTRED",
      "TANGERINE",
      "LEMON",
      "LIME",
      "TOXIC",
      "SPLASH",
      "SKY",
      "DEEPBLUE",
      "VIOLET",
      "DEVOTION",
      "SILVER",
      "SNOW",
    ],
  ]);
  assert.ok(grids[0].every((id) => itemCategory("color", id) === "colors"));
  assert.equal(emptyHooks("color", grids[0].length), 0);
  assert.equal(emptyHooks("color", lockerItems("color", "premium")[0].length), 0, "the sixteen Premium names too");
});

test("courts' and banners' Colors come as one grid of solids, in the rings' family order then black; Premium courts and banners come as their stories or scenes, then the sets", () => {
  const families = ["red", "orange", "yellow", "green", "turquoise", "blue", "purple", "pink", "silver", "black"];
  assert.deepEqual(lockerItems("court", "colors"), [families.map((f) => `court-${f}`)]);
  assert.deepEqual(lockerItems("header", "colors"), [families.map((f) => `band-${f}`)]);
  const [stories, sets] = lockerItems("court", "premium");
  assert.deepEqual([stories.at(-1), sets[0], sets.at(-1)], ["marble", "set-spirit", "set-gold"], "each easiest first");
  assert.deepEqual([...stories, ...sets], [...PREMIUM_ITEMS.court]);
  assert.deepEqual(lockerItems("header", "premium")[0].at(-1), "aurora", "the scenes first");
  assert.deepEqual(lockerItems("ring", "premium"), [[...PREMIUM_ITEMS.ring]], "rings: one grid");
  assert.deepEqual(lockerItems("color", "premium"), [[...PREMIUM_ITEMS.color]], "names: one grid");
});

test("Teams is one grid in the teams' order, and Default is the practice kits", () => {
  const [teams] = lockerItems("header", "teams");
  assert.equal(teams.length, 40);
  assert.ok(teams.every((id) => itemCategory("header", id) === "teams"));
  assert.ok(lockerItems("color", "default")[0].every((id) => itemCategory("color", id) === "default"));
});

test("a category a slot doesn't have gives no grids", () => {
  assert.deepEqual([lockerItems("ring", "galaxy"), lockerItems("color", "platinum")], [[], []]);
});

test("a banner's tier blurb is its trim and its kind's: a team's, a solid's or a gradient's, a Premium one's its scene; a story court's is its story", () => {
  assert.equal(tierBlurb("header", "aurora", 4), `Diamond trim · ${BANNER_SCENES.aurora[2]}`);
  assert.deepEqual(
    [
      tierBlurb("header", "LAL", 3),
      tierBlurb("header", "band-red", 5),
      tierBlurb("header", "mix-fade", 2),
      tierBlurb("court", "heat-check", 3),
      tierBlurb("court", "LAL", 3),
    ],
    [
      `Gold trim · ${BANNER_BLURBS.team[3]}`,
      `Prism trim · ${BANNER_BLURBS.solid[5]}`,
      `Silver trim · ${BANNER_BLURBS.gradient[2]}`,
      "Gold trim · its story, act one",
      `Gold trim · ${TIER_BLURBS.court[3]}`,
    ],
  );
});

test("other slots' blurbs carry no trim: a name's or ring's is its kind's", () => {
  assert.deepEqual(
    [tierBlurb("ring", "SKY", 2), tierBlurb("ring", "LAL", 3), tierBlurb("ring", "inferno", 5)],
    [RING_TIER_BLURBS.solid[2], RING_TIER_BLURBS.team[3], RING_TIER_BLURBS.premium[5]],
  );
  assert.equal(tierBlurb("ring", "kit-fog", 2), "", "a practice kit's ring has no tiers");
  assert.deepEqual(
    [tierBlurb("color", "SKY", 2), tierBlurb("color", "LAL", 3), tierBlurb("color", "inferno", 5)],
    [NAME_TIER_BLURBS.solid[2], NAME_TIER_BLURBS.team[3], NAME_TIER_BLURBS.premium[5]],
  );
  assert.equal(tierBlurb("color", "kit-fog", 2), "", "a practice kit's name has no tiers");
});

test("a banner nobody knows gets the gradients' blurb rather than failing", () => {
  assert.equal(tierBlurb("header", "nope", 4), `Diamond trim · ${BANNER_BLURBS.gradient[4]}`);
});
