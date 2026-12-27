import { COINS } from "./coins";

/**
 * Every cosmetic comes in five tiers (SLOT_TOP_TIER). Tier I is bought; II to V
 * are upgrades bought on top, each needing the one below. Names, rings and
 * banners build up a look at a time and only move at V (nameColors.ts,
 * ringStyles.ts, bannerStyles.ts); a court is a whole different floor at each
 * tier and never moves (courtStyles.ts). Jerseys have their own ladder of
 * sheens: silver, gold, diamond, prism.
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
export const SLOTS: readonly Slot[] = ["jersey", "color", "ring", "header", "court"];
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
  // Courts: courtStyles COURT_TIER_BLURBS.
  court: { 2: "", 3: "", 4: "", 5: "" },
  // Banners differ by kind: bannerStyles BANNER_TIER_BLURBS.
  header: { 2: "", 3: "", 4: "", 5: "" },
};

/** A worn court or header with its tier, as one value ("BOS", "BOS@3") for the parts that draw it. */
export const withTier = (id: string | undefined, tier: UpperTier | undefined): string | undefined =>
  id ? (tier ? `${id}@${tier}` : id) : undefined;

/** "BOS@3" -> { id: "BOS", tier: 3 }; a bare id is tier I. Courts and headers only. */
export function splitTier(value: string | null | undefined): { id: string | undefined; tier: Tier } {
  if (!value) return { id: undefined, tier: 1 };
  const m = /^(.*)@([2-5])$/.exec(value);
  return m ? { id: m[1], tier: Number(m[2]) as Tier } : { id: value, tier: 1 };
}
