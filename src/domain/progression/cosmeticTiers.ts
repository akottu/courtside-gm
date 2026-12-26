import { COINS } from "./coins";

/**
 * Every cosmetic comes in five tiers (SLOT_TOP_TIER). Tier I is bought (a few
 * Premium courts are earned through an achievement first); II to V are upgrades
 * bought on top, each needing the one below. Names, rings and banners build up a
 * look at a time and only move at V (nameColors.ts, ringStyles.ts,
 * bannerStyles.ts); courts climb their ladder below. Jerseys have their own
 * ladder of sheens: silver, gold, diamond, prism.
 *
 * Owned tiers are cosmetic ids in profiles.purchased_cosmetics: tier I is the
 * bare id ("ring:SKY", "jersey:23", "court:BOS"), the others carry "@2" to
 * "@5" ("ring:SKY@2"). The tier worn lives in the style (cosmetics.ts).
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

/** The cosmetic id for an item's tier ("ring:SKY", "ring:SKY@2"). */
export const tierItem = (slot: Slot, key: string, tier: Tier): string =>
  `${slot}:${key}${tier === 1 ? "" : `@${tier}`}`;

/** "ring:SKY@2" -> { slot: "ring", key: "SKY", tier: 2 }; null for anything else. */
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
  // Rings differ by kind: ringStyles RING_TIER_BLURBS.
  ring: { 2: "", 3: "", 4: "", 5: "" },
  court: { 2: "mirror shine, the city glows", 3: "LED lines", 4: "center pulse", 5: "spotlights and confetti" },
  // Banners differ by kind: bannerStyles BANNER_TIER_BLURBS.
  header: { 2: "", 3: "", 4: "", 5: "" },
};

/**
 * A court's trim: from tier II a metal edge round it, the same metals as a jersey's sheens, so the tier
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
