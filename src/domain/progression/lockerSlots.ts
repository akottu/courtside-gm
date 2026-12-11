import { isLockerJerseyKey, jerseyAvatarPlayer, jerseyKey } from "@/domain/players/jerseyAvatar";
import { COINS } from "./coins";
import { NAME_COLORS, RINGS, type ProfileStyle } from "./cosmetics";
import { COURTS, HEADERS, PREMIUM_SETS } from "./premiumCosmetics";
import { parseTierItem, SLOTS, tierPrice, type Slot, type Tier } from "./cosmeticTiers";

/**
 * The locker's five slots (jersey, name, ring, court, header): what's worn
 * in each and at which tier, and what any cosmetic costs at a tier.
 */

/** Tier I's price of an item, or null if there's no such item. Jerseys: the locker's (src/domain/players/jerseyCatalog). */
export function tierOnePrice(slot: Slot, key: string): number | null {
  const own = <T>(table: Record<string, T>): T | undefined =>
    Object.prototype.hasOwnProperty.call(table, key) ? table[key] : undefined;
  switch (slot) {
    case "jersey":
      return isLockerJerseyKey(key) ? COINS.JERSEY_COST : null;
    case "color":
      return own(PREMIUM_SETS) ? COINS.PREMIUM_TIERS[0] : (own(NAME_COLORS)?.cost ?? null);
    case "ring":
      return own(PREMIUM_SETS) ? COINS.PREMIUM_TIERS[0] : (own(RINGS)?.cost ?? null);
    case "court":
      return own(COURTS)?.cost ?? null;
    case "header":
      return own(HEADERS)?.cost ?? null;
  }
}

/** What a cosmetic id costs at its tier ("ring:gold@2"), or null if it isn't one. */
export function cosmeticPrice(id: string): number | null {
  const item = parseTierItem(id);
  if (!item) return null;
  const base = tierOnePrice(item.slot, item.key);
  return base === null ? null : tierPrice(base, item.tier);
}

export interface WornItem {
  slot: Slot;
  /** The item's key in its table ("gold", "BOS", a jersey's player id). */
  key: string;
  label: string;
  tier: Tier;
}

/** What a GM wears in each slot, and at which tier (null for an empty slot; a photo or initials isn't a jersey). */
export function wornItems(style: ProfileStyle): Record<Slot, WornItem | null> {
  const item = (slot: Slot, key: string | undefined, label: string | undefined, tier: 2 | 3 | undefined) =>
    key && label ? { slot, key, label, tier: (tier ?? 1) as Tier } : null;
  const legend = jerseyAvatarPlayer(style.avatar);
  // Another number he wore is its own jersey ("12-8").
  const jersey = jerseyKey(style.avatar) ?? undefined;
  const setOr = (key: string | undefined, table: Record<string, { label: string }>) =>
    key ? (PREMIUM_SETS[key]?.label ?? table[key]?.label) : undefined;
  const worn: Record<Slot, WornItem | null> = {
    jersey: item(
      "jersey",
      jersey,
      legend ? (jersey?.includes("-") ? `${legend.name} #${legend.number}` : legend.name) : undefined,
      style.avatarTier,
    ),
    color: item("color", style.color, setOr(style.color, NAME_COLORS), style.colorTier),
    ring: item("ring", style.ring, setOr(style.ring, RINGS), style.ringTier),
    court: item("court", style.court, style.court ? COURTS[style.court]?.label : undefined, style.courtTier),
    header: item("header", style.header, style.header ? HEADERS[style.header]?.label : undefined, style.headerTier),
  };
  return Object.fromEntries(SLOTS.map((s) => [s, worn[s]])) as Record<Slot, WornItem | null>;
}

const TIER_FIELD = {
  jersey: "avatarTier",
  color: "colorTier",
  ring: "ringTier",
  court: "courtTier",
  header: "headerTier",
} as const satisfies Record<Slot, keyof ProfileStyle>;

/** The style change that wears a slot's item at a tier (I is stored as no tier). */
export function slotTierPatch(slot: Slot, tier: Tier): Partial<ProfileStyle> {
  return { [TIER_FIELD[slot]]: tier === 1 ? undefined : tier };
}

/**
 * The locker's grids: columns on a phone and on a wider screen, and the
 * tiles before the items (No ring, Plain white, No court). Each grid's tiles
 * fill whole rows at both widths (tests/config/lockerGrids), so the last row
 * is never ragged. The classes in AvatarPicker and CourtShop match these.
 */
export const LOCKER_GRIDS: Record<"jersey" | "color" | "ring" | "court", { columns: [number, number]; extra: number }> =
  {
    jersey: { columns: [4, 8], extra: 0 },
    color: { columns: [2, 3], extra: 1 },
    ring: { columns: [3, 5], extra: 1 },
    court: { columns: [2, 4], extra: 1 },
  };

/**
 * Empty hooks after the jerseys: the locker has every 90+ jersey (a count the
 * pools decide), so its last row is topped up with blank tiles to fill whole
 * rows at both widths. 0 when the jerseys already fill their rows.
 */
export function emptyJerseyHooks(jerseys: number): number {
  const { columns, extra } = LOCKER_GRIDS.jersey;
  const row = columns.reduce((a, b) => (a * b) / gcd(a, b));
  return (row - ((jerseys + extra) % row)) % row;
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
