import { COINS } from "./coins";

/**
 * Every cosmetic comes in five tiers (SLOT_TOP_TIER). Tier I is got the way it
 * always was (earned through its achievement and bought, or bought outright for
 * premium ones); II to V are upgrades bought on top, each needing the one below.
 * Higher tiers move: what II to IV add depends on the slot (see the effect
 * ladders) and skips anything the item already does at tier I; V is each slot's
 * most dynamic effect, in the item's own colors. Jerseys have their own ladder
 * of sheens: silver, gold, diamond, prism.
 *
 * Owned tiers are cosmetic ids in profiles.purchased_cosmetics: tier I is the
 * bare id ("ring:gold", "jersey:23", "court:BOS"), the others carry "@2" to
 * "@5" ("ring:gold@2"). The tier worn lives in the style (cosmetics.ts).
 */

export type Tier = 1 | 2 | 3 | 4 | 5;
/** A tier past I: what a style stores for a slot. */
export type UpperTier = Exclude<Tier, 1>;
export const TIERS: readonly Tier[] = [1, 2, 3, 4, 5];
export const TIER_NAMES: Record<Tier, string> = { 1: "I", 2: "II", 3: "III", 4: "IV", 5: "V" };

/** The five things a GM wears, in the order the locker shows them. */
export type Slot = "jersey" | "color" | "ring" | "court" | "header";
export const SLOTS: readonly Slot[] = ["jersey", "color", "ring", "court", "header"];
export const SLOT_LABELS: Record<Slot, string> = {
  jersey: "Jersey",
  color: "Name",
  ring: "Ring",
  court: "Court",
  header: "Banner",
};

/** The highest tier of each slot: V for all. */
export const SLOT_TOP_TIER: Record<Slot, Tier> = { jersey: 5, color: 5, ring: 5, court: 5, header: 5 };

/** A slot's tiers, I to its top. */
export const slotTiers = (slot: Slot): Tier[] => TIERS.filter((t) => t <= SLOT_TOP_TIER[slot]);

/** What a tier costs on its own, for an item whose tier I costs `base` (Premium has its own ladder). */
export function tierPrice(base: number, tier: Tier): number {
  return base * COINS.TIER_PRICE_STEPS[tier - 1];
}

/** The cosmetic id for an item's tier ("ring:gold", "ring:gold@2"). */
export const tierItem = (slot: Slot, key: string, tier: Tier): string =>
  `${slot}:${key}${tier === 1 ? "" : `@${tier}`}`;

/** "ring:gold@2" -> { slot: "ring", key: "gold", tier: 2 }; null for anything else. */
export function parseTierItem(id: string): { slot: Slot; key: string; tier: Tier } | null {
  const m = /^(jersey|color|ring|court|header):([A-Za-z0-9_-]+)(?:@([2-5]))?$/.exec(id);
  if (!m) return null;
  const slot = m[1] as Slot;
  const tier = (m[3] ? Number(m[3]) : 1) as Tier;
  return tier > SLOT_TOP_TIER[slot] ? null : { slot, key: m[2], tier };
}

/** The item an upgrade needs first: the tier right below it (null for tier I or not a cosmetic). */
export function tierNeeds(id: string): string | null {
  const item = parseTierItem(id);
  if (!item || item.tier === 1) return null;
  return tierItem(item.slot, item.key, (item.tier - 1) as Tier);
}

/** The highest tier of an item owned (0 for none). */
export function ownedTier(slot: Slot, key: string, owned: readonly string[]): 0 | Tier {
  for (const tier of slotTiers(slot).reverse()) if (owned.includes(tierItem(slot, key, tier))) return tier;
  return 0;
}

/** The tier to wear when picking an item: the best one owned, as stored (nothing for I). */
export function bestTier(slot: Slot, key: string, owned: readonly string[]): UpperTier | undefined {
  const t = ownedTier(slot, key, owned);
  return t === 0 || t === 1 ? undefined : t;
}

/**
 * The effects an item shows at a tier: what it has at tier I, plus one more
 * from the slot's ladder for each tier from II to IV (skipping those it already
 * has), and at V the ladder's last rung, whatever the item does.
 */
export function tierEffects<E extends string>(ladder: readonly E[], base: readonly E[], tier: Tier): Set<E> {
  const on = new Set(base);
  const top = ladder[ladder.length - 1];
  let extra = Math.min(tier, 4) - 1;
  for (const effect of ladder.slice(0, -1)) {
    if (extra === 0) break;
    if (on.has(effect)) continue;
    on.add(effect);
    extra--;
  }
  if (tier === 5) on.add(top);
  return on;
}

/**
 * What a court shows at a tier. A court with a story (the Premium ones): spotlights from II, then its story an act
 * at a time, III to V (one, two, then all three acts). Any other court climbs COURT_LADDER, keeping each tier's
 * effects on the way up. Either way it keeps what it does at tier I.
 */
export function courtTierShow(
  hasStory: boolean,
  base: readonly CourtEffect[],
  tier: Tier,
): { effects: Set<CourtEffect>; acts: 0 | 1 | 2 | 3 } {
  const effects = new Set(base);
  if (!hasStory) {
    for (const t of [2, 3, 4, 5] as const) if (t <= tier) COURT_LADDER[t].forEach((e) => effects.add(e));
    return { effects, acts: 0 };
  }
  if (tier >= 2) effects.add("spotlight");
  return { effects, acts: tier <= 2 ? 0 : ((tier - 2) as 1 | 2 | 3) };
}

/**
 * What higher tiers add, by slot, in order; the last rung is tier V's: a name's
 * shine (a light gliding across the letters as its glow swells), a ring's comet
 * of light inside a halo of its own colors, a court's or banner's spotlights. A rung before it that an
 * item can only reach because it already does an earlier one at tier I
 * ("glints" on a court that shimmers, a banner that flows) keeps every tier
 * adding something.
 */
export const RING_EFFECTS = ["spin", "glow", "glints", "halo"] as const;
export const NAME_EFFECTS = ["flow", "glow", "glints", "shine"] as const;
/**
 * A court's effects. Tier I looks some Premium courts have: "shimmer" (a polished floor with a light sweeping
 * across) and "glow" (glowing lines). The rest are what tiers add (COURT_LADDER): "mirror" (the floor reflects the
 * lane, under a gloss), "cityGlow" (the city's name on the apron glows), "led" (lights running along the lines),
 * "pulse" (the center mark pulses, sending a shimmer across the floor each time), "spotlight", "confetti" (bursts of
 * it in the court's colors).
 */
export type CourtEffect = "shimmer" | "glow" | "mirror" | "cityGlow" | "led" | "pulse" | "spotlight" | "confetti";
/** What each tier adds to a court without a story, on top of the tiers below it. */
export const COURT_LADDER: Record<UpperTier, readonly CourtEffect[]> = {
  2: ["mirror", "cityGlow"],
  3: ["led"],
  4: ["pulse"],
  5: ["spotlight", "confetti"],
};
/**
 * A banner's tiers, by kind: each kind has its own decorations, never another's. Solids: II a gloss and a glowing
 * edge, III LED lights running round the border, IV rings pulsing out, V confetti. Gradients: II a light sweep,
 * III glitter rising, IV speed lines and chevrons, V lightning crackling along the edges. Teams: II the stripes
 * sliding left for good and arena lights along the top, III the crowd, IV camera flashes, V spotlights.
 */
export type BannerKind = "solid" | "gradient" | "team";
export type BannerEffect =
  | "gloss"
  | "edge"
  | "led"
  | "rings"
  | "confetti"
  | "sweep"
  | "glitter"
  | "streaks"
  | "lightning"
  | "slide"
  | "arena"
  | "crowd"
  | "flashes"
  | "spotlight";
export const BANNER_LADDERS: Record<BannerKind, Record<UpperTier, readonly BannerEffect[]>> = {
  solid: { 2: ["gloss", "edge"], 3: ["led"], 4: ["rings"], 5: ["confetti"] },
  gradient: { 2: ["sweep"], 3: ["glitter"], 4: ["streaks"], 5: ["lightning"] },
  team: { 2: ["slide", "arena"], 3: ["crowd"], 4: ["flashes"], 5: ["spotlight"] },
};
/** What a banner shows at a tier: its kind's ladder up to that tier. */
export function bannerTierShow(kind: BannerKind, tier: Tier): Set<BannerEffect> {
  const on = new Set<BannerEffect>();
  for (const t of [2, 3, 4, 5] as const) if (t <= tier) BANNER_LADDERS[kind][t].forEach((e) => on.add(e));
  return on;
}
/** What each banner tier adds, in a few words, by kind. */
export const BANNER_BLURBS: Record<BannerKind, Record<UpperTier, string>> = {
  solid: { 2: "gloss and a glowing edge", 3: "LED lights", 4: "rings pulse out", 5: "confetti" },
  gradient: { 2: "a light sweep", 3: "glitter", 4: "speed lines", 5: "lightning" },
  team: { 2: "stripes on the move, arena lights", 3: "the crowd", 4: "camera flashes", 5: "spotlights" },
};
/**
 * A jersey's sheen at each tier past I: II silver, III gold, then from IV its group's own (a Platinum jersey's
 * platinum, a Diamond's diamond, a Galaxy's prism); V keeps that sheen and adds sparkles of its color
 * (jerseySparkles). Each sheen replaces the last.
 */
export type JerseyFoil = "silver" | "gold" | "platinum" | "diamond" | "prism";
const TOP_FOIL: Record<"platinum" | "diamond" | "galaxy", JerseyFoil> = {
  platinum: "platinum",
  diamond: "diamond",
  galaxy: "prism",
};
export const jerseyFoil = (
  tier: Tier,
  group: "platinum" | "diamond" | "galaxy" = "platinum",
): JerseyFoil | undefined => (tier === 1 ? undefined : tier === 2 ? "silver" : tier === 3 ? "gold" : TOP_FOIL[group]);
/** Whether a jersey's tier sparkles: V, in its sheen's color. */
export const jerseySparkles = (tier: Tier): boolean => tier === 5;

/** What each tier does, in a few words, for the locker. */
export const TIER_BLURBS: Record<Slot, Record<UpperTier, string>> = {
  jersey: { 2: "silver sheen", 3: "gold sheen", 4: "diamond sheen", 5: "prism" },
  // Names differ by kind: nameColors NAME_TIER_BLURBS.
  color: { 2: "", 3: "", 4: "", 5: "" },
  ring: { 2: "spins", 3: "spins faster and glows", 4: "adds glints", 5: "a comet circles it" },
  court: { 2: "mirror shine, the city glows", 3: "LED lines", 4: "center pulse", 5: "spotlights and confetti" },
  // Banners differ by kind: BANNER_BLURBS.
  header: BANNER_BLURBS.gradient,
};

/**
 * A court's or banner's trim: from tier II a metal edge round it, the same metals as a jersey's sheens, so the tier
 * reads at a glance even held still (src/components/ui/TierTrim).
 */
export type TierTrim = "silver" | "gold" | "diamond" | "prism";
export const TIER_TRIM: Record<UpperTier, TierTrim> = { 2: "silver", 3: "gold", 4: "diamond", 5: "prism" };
export const TRIM_LABELS: Record<TierTrim, string> = {
  silver: "Silver trim",
  gold: "Gold trim",
  diamond: "Diamond trim",
  prism: "Prism trim",
};
export const trimOf = (tier: Tier): TierTrim | null => (tier === 1 ? null : TIER_TRIM[tier]);

/** A worn court or header with its tier, as one value ("BOS", "BOS@3") for the parts that draw it. */
export const withTier = (id: string | undefined, tier: UpperTier | undefined): string | undefined =>
  id ? (tier ? `${id}@${tier}` : id) : undefined;

/** "BOS@3" -> { id: "BOS", tier: 3 }; a bare id is tier I. Courts and headers only. */
export function splitTier(value: string | null | undefined): { id: string | undefined; tier: Tier } {
  if (!value) return { id: undefined, tier: 1 };
  const m = /^(.*)@([2-5])$/.exec(value);
  return m ? { id: m[1], tier: Number(m[2]) as Tier } : { id: value, tier: 1 };
}
