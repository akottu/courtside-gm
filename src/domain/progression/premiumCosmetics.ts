import { PREMIUM_NAME_IDS } from "./nameColors";
import { PREMIUM_RING_IDS } from "./ringStyles";
import { PREMIUM_BANNER_IDS } from "./bannerStyles";
import { PREMIUM_COURT_IDS } from "./courtStyles";
import { type Slot } from "./cosmeticTiers";

/**
 * Premium cosmetics: the expensive end of the shop, sixteen gradients in every slot (name colors, rings, banners and
 * courts: nameColors.ts, ringStyles.ts, bannerStyles.ts, courtStyles.ts), each just bought with coins, on its own
 * price ramp, with tiers II to V like every cosmetic (src/domain/progression/cosmeticTiers.ts).
 *
 * Bought items are cosmetic ids in profiles.purchased_cosmetics: "ring:dynasty", "ring:dynasty@2",
 * "color:inferno@2", "court:BOS@2", "header:aurora". What's worn lives in the style
 * (src/domain/progression/cosmetics.ts).
 */

export { TIERS, TIER_NAMES, tierItem, ownedTier, type Tier } from "./cosmeticTiers";

/** The locker's Premium items, by slot: the sixteen gradients in each. */
export const PREMIUM_ITEMS: Record<Exclude<Slot, "jersey">, readonly string[]> = {
  color: PREMIUM_NAME_IDS,
  ring: PREMIUM_RING_IDS,
  court: PREMIUM_COURT_IDS,
  header: PREMIUM_BANNER_IDS,
};

/** How the Premium tab groups a slot's items: one run each. */
export const PREMIUM_SECTIONS: Record<Exclude<Slot, "jersey">, [title: string | null, ids: readonly string[]][]> = {
  color: [[null, PREMIUM_ITEMS.color]],
  ring: [[null, PREMIUM_ITEMS.ring]],
  court: [[null, PREMIUM_ITEMS.court]],
  header: [[null, PREMIUM_ITEMS.header]],
};
const PREMIUM_LOOKUP = new Map(Object.entries(PREMIUM_ITEMS).map(([slot, keys]) => [slot, new Set(keys)]));

/** Whether an item is on the Premium shelf (PREMIUM_ITEMS). */
export function isPremiumItem(slot: Slot, key: string): boolean {
  return PREMIUM_LOOKUP.get(slot)?.has(key) ?? false;
}
