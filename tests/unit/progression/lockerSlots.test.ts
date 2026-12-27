// The locker's slots (src/domain/progression/lockerSlots.ts): any cosmetic's price at a tier (the server's
// price list), what's worn in each slot at which tier, and the change that wears another tier.
import { test } from "node:test";
import assert from "node:assert/strict";
import { COINS } from "@/domain/progression/coins";
import { NAME_COLORS, parseStyle, RINGS } from "@/domain/progression/cosmetics";
import { tierPrice } from "@/domain/progression/cosmeticTiers";
import {
  cosmeticPrice,
  emptyHooks,
  itemCategory,
  jerseyGroup,
  jerseyGroupOf,
  jerseyItems,
  lockerItems,
  SLOT_CATEGORIES,
  slotTierPatch,
  tierBlurb,
  tierOnePrice,
  unlockHint,
  wornItems,
} from "@/domain/progression/lockerSlots";
import { COURT_TIER_BLURBS, COURTS, PREMIUM_COURT_IDS } from "@/domain/progression/courtStyles";
import { PREMIUM_ITEMS } from "@/domain/progression/premiumCosmetics";
import { BANNER_TIER_BLURBS, BANNERS } from "@/domain/progression/bannerStyles";
import { NAME_TIER_BLURBS } from "@/domain/progression/nameColors";
import { RING_TIER_BLURBS } from "@/domain/progression/ringStyles";

// ── Happy ────────────────────────────────────────────────────────────

test("tier I of each slot: a jersey by its group, a name, ring, court or banner by its kind", () => {
  assert.deepEqual(
    [
      tierOnePrice("jersey", "12-lakers-8"),
      tierOnePrice("ring", "DEEPBLUE"),
      tierOnePrice("color", "ATL"),
      tierOnePrice("ring", "dynasty"),
      tierOnePrice("court", "dynasty"),
      tierOnePrice("court", "BOS"),
      tierOnePrice("court", "SKY"),
      tierOnePrice("header", "VIOLET"),
    ],
    [
      COINS.JERSEY_COSTS[jerseyGroup("12-lakers-8")!],
      COINS.RING_PRICES.solid[0],
      COINS.NAME_PRICES.team[0],
      COINS.RING_PRICES.premium[0],
      COINS.COURT_PRICES.premium[0],
      COINS.COURT_PRICES.team[0],
      COINS.COURT_PRICES.solid[0],
      COINS.BANNER_PRICES.solid[0],
    ],
  );
});

test("a jersey's upgrades cost tier I's price at their step; names, rings, courts and banners have their own ladders", () => {
  assert.equal(cosmeticPrice("court:BOS@2"), COINS.COURT_PRICES.team[1]);
  assert.equal(cosmeticPrice("court:SKY@5"), COINS.COURT_PRICES.solid[4]);
  assert.equal(cosmeticPrice("jersey:1@3"), tierPrice(COINS.JERSEY_COSTS.galaxy, 3), "Jordan's Bulls #23 is a Galaxy");
  assert.equal(cosmeticPrice("ring:dynasty@3"), COINS.RING_PRICES.premium[2]);
  assert.equal(cosmeticPrice("ring:BOS@4"), COINS.RING_PRICES.team[3]);
  assert.equal(cosmeticPrice("court:dynasty@3"), COINS.COURT_PRICES.premium[2]);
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
      ["header", "aurora", BANNERS.aurora.label, 3],
      ["court", "BOS", COURTS.BOS.label, 1],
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

test("a Colors, Teams or Premium jersey costs its kind's ramp at each tier", () => {
  assert.deepEqual(
    [
      cosmeticPrice("jersey:c-SKY"),
      cosmeticPrice("jersey:c-SKY@5"),
      cosmeticPrice("jersey:t-LAL@2"),
      cosmeticPrice("jersey:p-inferno@3"),
    ],
    [
      COINS.JERSEY_PRICES.colors[0],
      COINS.JERSEY_PRICES.colors[4],
      COINS.JERSEY_PRICES.teams[1],
      COINS.JERSEY_PRICES.premium[2],
    ],
  );
});

test("a designed jersey is worn under its own name, at its tier", () => {
  const worn = (avatar: string, avatarTier?: 2 | 3) => {
    const j = wornItems({ avatar, avatarTier }).jersey;
    return [j?.key, j?.label, j?.tier];
  };
  assert.deepEqual(worn("jersey:c-SKY", 3), ["c-SKY", "Sky Hook", 3]);
  assert.deepEqual(worn("jersey:t-LAL"), ["t-LAL", "Lakers", 1]);
  assert.deepEqual(worn("jersey:p-inferno", 2), ["p-inferno", "Inferno", 2]);
});

test("the jersey's tabs are Default, Colors, Teams, Premium and Legends; Legends come in three groups that fill their rows", () => {
  assert.deepEqual(SLOT_CATEGORIES.jersey, ["default", "colors", "teams", "premium", "legends"]);
  const legends = jerseyItems("legends");
  assert.deepEqual(
    legends.map((g) => g.group),
    ["galaxy", "diamond", "platinum"],
  );
  for (const g of legends) {
    assert.ok(g.keys.length > 0, g.group);
    assert.equal(emptyHooks("jersey", g.keys.length), 0, `${g.group}: ${g.keys.length}`);
    for (const key of g.keys) assert.equal(jerseyGroup(key), g.group, key);
  }
  assert.equal(emptyHooks("jerseySolid", jerseyItems("colors")[0].keys.length), 0);
  assert.equal(emptyHooks("jersey", jerseyItems("teams")[0].keys.length), 0);
  assert.equal(emptyHooks("jersey", jerseyItems("premium")[0].keys.length), 0);
});

test("a jersey's tier blurb is its kind's look at that tier", () => {
  assert.deepEqual(
    [
      tierBlurb("jersey", "c-SKY", 2),
      tierBlurb("jersey", "p-inferno", 5),
      tierBlurb("jersey", "t-LAL", 4),
      tierBlurb("jersey", "1", 5),
    ],
    ["halftone hem", "blackout", "City", "All-Star"],
  );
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
    "jersey:c-NOPE",
    "jersey:t-XXX",
    "jersey:p-nope",
    "jersey:c-SKY@6",
    "color:toString",
    "court:constructor@2",
    "court:usa",
    "court:set-gold",
    "court:court-blue",
    "court:VAN",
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
      itemCategory("jersey", "c-SKY"),
      itemCategory("jersey", "t-LAL"),
      itemCategory("jersey", "p-inferno"),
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
      itemCategory("court", "dynasty"),
      itemCategory("court", "kit-fog"),
      itemCategory("court", "DEEPBLUE"),
      itemCategory("header", "DEEPBLUE"),
      itemCategory("header", "LAL"),
      itemCategory("header", "aurora"),
    ],
    [
      "default",
      "legends",
      "colors",
      "teams",
      "premium",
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
      "default",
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
    ["header", BANNERS],
  ] as const)
    for (const key of Object.keys(table)) assert.ok(SLOT_CATEGORIES[slot].includes(itemCategory(slot, key)), key);
});

test("jerseys split by their best season: Galaxy 99, Diamond 95 to 98, Platinum the rest, each group one price", () => {
  assert.deepEqual([99, 98, 95, 94, 89].map(jerseyGroupOf), ["galaxy", "diamond", "diamond", "platinum", "platinum"]);
  assert.equal(jerseyGroup("1"), "galaxy");
  assert.equal(tierOnePrice("jersey", "1"), COINS.JERSEY_COSTS.galaxy);
  assert.equal(jerseyGroup("not-a-jersey"), null);
  assert.equal(jerseyGroup("c-SKY"), null, "a Colors jersey isn't a Legend");
  assert.ok(
    COINS.JERSEY_COSTS.platinum < COINS.JERSEY_COSTS.diamond && COINS.JERSEY_COSTS.diamond < COINS.JERSEY_COSTS.galaxy,
  );
});

test("a court's tabs are Default, Colors, Teams and Premium; a kit's court has one tier, every other court five", () => {
  assert.deepEqual(SLOT_CATEGORIES.court, ["default", "colors", "teams", "premium"]);
  for (const [id, c] of Object.entries(COURTS)) assert.equal(c.tiers.length, c.kind === "kit" ? 1 : 5, id);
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
  assert.ok(rings[0].every((id) => itemCategory("ring", id) === "colors" && RINGS[id].kind === "solid"));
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

test("courts', rings' and banners' Colors are the names' twelve solids; every Premium slot is one grid in the gradients' order", () => {
  for (const slot of ["court", "header"] as const)
    assert.deepEqual(lockerItems(slot, "colors"), lockerItems("color", "colors"), slot);
  assert.deepEqual(lockerItems("court", "premium"), [[...PREMIUM_COURT_IDS]], "courts: one grid");
  assert.equal(emptyHooks("court", PREMIUM_COURT_IDS.length), 0, "the sixteen Premium courts fill 4s");
  assert.deepEqual(lockerItems("header", "premium"), [[...PREMIUM_ITEMS.header]], "banners: one grid");
  assert.deepEqual(lockerItems("ring", "premium"), [[...PREMIUM_ITEMS.ring]], "rings: one grid");
  assert.deepEqual(lockerItems("color", "premium"), [[...PREMIUM_ITEMS.color]], "names: one grid");
});

test("Teams is one grid in the teams' order, and Default is the practice kits", () => {
  const [teams] = lockerItems("header", "teams");
  assert.equal(teams.length, 32);
  assert.ok(teams.every((id) => itemCategory("header", id) === "teams"));
  assert.ok(lockerItems("color", "default")[0].every((id) => itemCategory("color", id) === "default"));
});

test("a category a slot doesn't have gives no grids", () => {
  assert.deepEqual(jerseyItems("default"), []);
  assert.deepEqual(jerseyItems("diamond"), []);
  assert.deepEqual([lockerItems("ring", "galaxy"), lockerItems("color", "platinum")], [[], []]);
});

test("a court's tier blurb is the same floor at that tier for every kind; a kit's court has none", () => {
  assert.deepEqual(
    [tierBlurb("court", "LAL", 3), tierBlurb("court", "SKY", 4), tierBlurb("court", "dynasty", 5)],
    [COURT_TIER_BLURBS[3], COURT_TIER_BLURBS[4], COURT_TIER_BLURBS[5]],
  );
  assert.equal(tierBlurb("court", "kit-fog", 2), "");
});

test("a name's, ring's or banner's blurb is its kind's", () => {
  assert.deepEqual(
    [tierBlurb("header", "SKY", 2), tierBlurb("header", "LAL", 3), tierBlurb("header", "inferno", 5)],
    [BANNER_TIER_BLURBS.solid[2], BANNER_TIER_BLURBS.team[3], BANNER_TIER_BLURBS.premium[5]],
  );
  assert.equal(tierBlurb("header", "kit-fog", 2), "", "a practice kit's banner has no tiers");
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

test("a banner nobody knows, or a retired one, gets no blurb rather than failing", () => {
  for (const key of ["nope", "band-red", "set-inferno", "toString"]) assert.equal(tierBlurb("header", key, 4), "", key);
});
