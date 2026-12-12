import { COINS } from "./coins";

/**
 * Every cosmetic comes in tiers: three for most, five for jerseys
 * (SLOT_TOP_TIER). Tier I is got the way it always was
 * (earned through its achievement and bought, or bought outright for premium
 * ones); II and III are upgrades bought on top, each needing the one below.
 * Higher tiers move: what each adds depends on the slot (see the effect
 * ladders), and skips anything the item already does at tier I.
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
  header: "Header",
};

/** The highest tier of each slot: jerseys go to V (prism), the rest to III. */
export const SLOT_TOP_TIER: Record<Slot, Tier> = { jersey: 5, color: 3, ring: 3, court: 3, header: 3 };

/** A slot's tiers, I to its top. */
export const slotTiers = (slot: Slot): Tier[] => TIERS.filter((t) => t <= SLOT_TOP_TIER[slot]);

/** What a tier costs on its own, for an item whose tier I costs `base`. */
export function tierPrice(base: number, tier: Tier): number {
  if (tier === 1) return base;
  const raw = base * COINS.TIER_PRICE_STEPS[tier - 1];
  return Math.min(COINS.TIER_PRICE_CAP, Math.round(raw / 50) * 50);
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
 * from the slot's ladder for each tier past I (skipping those it already has).
 */
export function tierEffects<E extends string>(ladder: readonly E[], base: readonly E[], tier: Tier): Set<E> {
  const on = new Set(base);
  let extra = tier - 1;
  for (const effect of ladder) {
    if (extra === 0) break;
    if (on.has(effect)) continue;
    on.add(effect);
    extra--;
  }
  return on;
}

/** What higher tiers add, by slot, in order. */
export const RING_EFFECTS = ["spin", "glow"] as const;
export const NAME_EFFECTS = ["flow", "glow"] as const;
/** A jersey's sheen at each tier past I: white, gold, diamond (with glints), then prism. Each replaces the last. */
export type JerseyFoil = "shine" | "gold" | "diamond" | "prism";
const JERSEY_FOILS: Record<UpperTier, JerseyFoil> = { 2: "shine", 3: "gold", 4: "diamond", 5: "prism" };
export const jerseyFoil = (tier: Tier): JerseyFoil | undefined => (tier === 1 ? undefined : JERSEY_FOILS[tier]);
export const COURT_EFFECTS = ["shimmer", "glow", "pulse"] as const;
export const HEADER_EFFECTS = ["flow", "sweep", "glow"] as const;

/** What each tier does, in a few words, for the locker. */
export const TIER_BLURBS: Record<Slot, Partial<Record<UpperTier, string>>> = {
  jersey: { 2: "white sheen", 3: "gold sheen", 4: "diamond sheen", 5: "prism" },
  color: { 2: "flows", 3: "flows and glows" },
  ring: { 2: "spins", 3: "spins faster and glows" },
  court: { 2: "comes alive", 3: "comes alive and glows" },
  header: { 2: "moves", 3: "moves and glows" },
};

/** A worn court or header with its tier, as one value ("BOS", "BOS@3") for the parts that draw it. */
export const withTier = (id: string | undefined, tier: UpperTier | undefined): string | undefined =>
  id ? (tier ? `${id}@${tier}` : id) : undefined;

/** "BOS@3" -> { id: "BOS", tier: 3 }; a bare id is tier I. Courts and headers only (their tiers go to III). */
export function splitTier(value: string | null | undefined): { id: string | undefined; tier: Tier } {
  if (!value) return { id: undefined, tier: 1 };
  const m = /^(.*)@([23])$/.exec(value);
  return m ? { id: m[1], tier: Number(m[2]) as Tier } : { id: value, tier: 1 };
}
