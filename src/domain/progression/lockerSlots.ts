import { isLockerJerseyKey, jerseyAvatarPlayer, jerseyKey } from "@/domain/players/jerseyAvatar";
import { COINS } from "./coins";
import { FRANCHISES, NAME_COLORS, RINGS, type ProfileStyle } from "./cosmetics";
import { COURTS, HEADERS, PREMIUM_SETS } from "./premiumCosmetics";
import { parseTierItem, SLOTS, tierPrice, type Slot, type Tier } from "./cosmeticTiers";
import { isKitKey, pinnyKit } from "./practiceKits";

/**
 * The locker's five slots (jersey, name, ring, court, header): what's worn
 * in each and at which tier, and what any cosmetic costs at a tier.
 */

/**
 * Tier I's price of an item, or null if there's no such item for sale. Jerseys: the locker's
 * (src/domain/players/jerseyCatalog). The practice kits' defaults are everyone's and never sold.
 */
export function tierOnePrice(slot: Slot, key: string): number | null {
  if (isKitKey(key)) return null;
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
  /** The item's key in its table ("gold", "BOS", "kit-fog", a jersey's player id, "pinny:fog"). */
  key: string;
  label: string;
  tier: Tier;
  /** A practice kit's default: everyone's, with no tiers. */
  default?: boolean;
}

/** What a GM wears in each slot, and at which tier (null for an empty slot; a photo or initials isn't a jersey). */
export function wornItems(style: ProfileStyle): Record<Slot, WornItem | null> {
  const item = (slot: Slot, key: string | undefined, label: string | undefined, tier: 2 | 3 | undefined) =>
    key && label ? { slot, key, label, tier: (tier ?? 1) as Tier, ...(isKitKey(key) ? { default: true } : {}) } : null;
  const pinny = pinnyKit(style.avatar);
  const legend = jerseyAvatarPlayer(style.avatar);
  // Another number he wore is its own jersey ("12-8").
  const jersey = jerseyKey(style.avatar) ?? undefined;
  const setOr = (key: string | undefined, table: Record<string, { label: string }>) =>
    key ? (PREMIUM_SETS[key]?.label ?? table[key]?.label) : undefined;
  const worn: Record<Slot, WornItem | null> = {
    jersey: pinny
      ? { slot: "jersey", key: style.avatar!, label: `${pinny.label} practice jersey`, tier: 1, default: true }
      : item(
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

/** The locker's categories: each slot's items in groups, Default first and Premium last. */
export type LockerCategory = "default" | "players" | "colors" | "gradients" | "teams" | "specials" | "premium";

export const CATEGORY_LABELS: Record<LockerCategory, string> = {
  default: "Default",
  players: "Players",
  colors: "Colors",
  gradients: "Gradients",
  teams: "Teams",
  specials: "Specials",
  premium: "Premium",
};

export const SLOT_CATEGORIES: Record<Slot, readonly LockerCategory[]> = {
  jersey: ["default", "players"],
  color: ["default", "colors", "gradients", "teams", "premium"],
  ring: ["default", "colors", "gradients", "teams", "premium"],
  court: ["default", "teams", "specials", "premium"],
  header: ["default", "colors", "teams", "premium"],
};

const FRANCHISE_IDS = new Set(FRANCHISES.map((f) => f.id));
/** Courts for an event or earned in play (Team USA, the Finals, the streak and Daily Draft courts). */
const SPECIAL_COURTS = new Set(["usa", "finals"]);

/** The category an item is shown under in its slot ("ring", "gold" -> "colors"). */
export function itemCategory(slot: Slot, key: string): LockerCategory {
  if (isKitKey(key) || pinnyKit(key)) return "default";
  if (slot === "jersey") return "players";
  if (FRANCHISE_IDS.has(key)) return "teams";
  if ((slot === "color" || slot === "ring") && PREMIUM_SETS[key]) return "premium";
  switch (slot) {
    case "color":
      return NAME_COLORS[key]?.gradient ? "gradients" : "colors";
    case "ring":
      return RINGS[key]?.css.startsWith("conic") ? "gradients" : "colors";
    case "court":
      return COURTS[key]?.earnedBy || SPECIAL_COURTS.has(key) ? "specials" : "premium";
    case "header":
      return HEADERS[key]?.plain ? "colors" : "premium";
  }
}

/**
 * The locker's grids: columns on a phone and on a wider screen. Every grid's
 * last row is topped up with blank tiles (emptyHooks) so it's never ragged.
 * The classes in the locker's components match these (tests/config/lockerGrids).
 */
export const LOCKER_GRIDS: Record<"jersey" | "color" | "ring" | "court", { columns: [number, number] }> = {
  jersey: { columns: [4, 8] },
  color: { columns: [2, 4] },
  ring: { columns: [4, 8] },
  court: { columns: [2, 4] },
};

/** Blank tiles after a grid's items so its last row is full at both widths: 0 when they already fill their rows. */
export function emptyHooks(grid: keyof typeof LOCKER_GRIDS, items: number): number {
  const [a, b] = LOCKER_GRIDS[grid].columns;
  const row = (a * b) / gcd(a, b);
  return (row - (items % row)) % row;
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
