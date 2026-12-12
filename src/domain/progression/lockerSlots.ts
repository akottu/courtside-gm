import { isLockerJerseyKey, jerseyAvatarPlayer, jerseyKey } from "@/domain/players/jerseyAvatar";
import { JERSEYS } from "@/domain/players/jerseyIndex.generated";
import { COINS } from "./coins";
import { NAME_COLORS, RINGS, type ProfileStyle } from "./cosmetics";
import { isCosmeticTeam } from "./franchises";
import { COURTS, HEADERS, isPremiumItem, PREMIUM_SETS } from "./premiumCosmetics";
import { parseTierItem, SLOTS, tierPrice, type Slot, type Tier, type UpperTier } from "./cosmeticTiers";
import { isKitKey, pinnyKit } from "./practiceKits";

/**
 * The locker's five slots (jersey, name, ring, court, header): what's worn
 * in each and at which tier, and what any cosmetic costs at a tier.
 */

/** The locker's jersey groups, by the rating tier of a jersey's best season. */
export type JerseyGroup = "platinum" | "diamond" | "galaxy";

const JERSEY_RATING = new Map(JERSEYS.map((v) => [v.key, v.rating]));

/** A rating's jersey group: Galaxy 99, Diamond 95 to 98, Platinum below (90+, and the few extras). */
export const jerseyGroupOf = (rating: number): JerseyGroup =>
  rating >= 99 ? "galaxy" : rating >= 95 ? "diamond" : "platinum";

/** A locker jersey's group ("12" Kobe's Lakers #24), or null if it isn't one. */
export function jerseyGroup(key: string): JerseyGroup | null {
  const r = JERSEY_RATING.get(key);
  return r === undefined ? null : jerseyGroupOf(r);
}

/**
 * Tier I's price of an item, or null if there's no such item for sale. Jerseys: the locker's
 * (src/domain/players/jerseyCatalog). The practice kits' defaults are everyone's and never sold.
 */
export function tierOnePrice(slot: Slot, key: string): number | null {
  if (isKitKey(key)) return null;
  // The Premium shelf has its own ladder (COINS.PREMIUM_PRICES).
  if (isPremiumItem(slot, key)) return COINS.PREMIUM_PRICES[0];
  const own = <T>(table: Record<string, T>): T | undefined =>
    Object.prototype.hasOwnProperty.call(table, key) ? table[key] : undefined;
  switch (slot) {
    case "jersey":
      return isLockerJerseyKey(key) ? COINS.JERSEY_COSTS[jerseyGroup(key)!] : null;
    case "color":
      return own(NAME_COLORS)?.cost ?? null;
    case "ring":
      return own(RINGS)?.cost ?? null;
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
  // Premium items have their own ladder (10,000, 25,000, 50,000).
  if (isPremiumItem(item.slot, item.key)) return COINS.PREMIUM_PRICES[item.tier - 1] ?? null;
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
  const item = (slot: Slot, key: string | undefined, label: string | undefined, tier: UpperTier | undefined) =>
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
export type LockerCategory = "default" | "platinum" | "diamond" | "galaxy" | "colors" | "teams" | "special" | "premium";

export const CATEGORY_LABELS: Record<LockerCategory, string> = {
  default: "Default",
  platinum: "Platinum",
  diamond: "Diamond",
  galaxy: "Galaxy",
  colors: "Colors",
  teams: "Teams",
  special: "Special",
  premium: "Premium",
};

export const SLOT_CATEGORIES: Record<Slot, readonly LockerCategory[]> = {
  jersey: ["default", "platinum", "diamond", "galaxy"],
  color: ["default", "colors", "teams", "premium"],
  ring: ["default", "colors", "teams", "premium"],
  court: ["default", "teams", "special", "premium"],
  header: ["default", "colors", "teams", "premium"],
};

/** The category an item is shown under in its slot ("ring", "gold" -> "colors"). */
export function itemCategory(slot: Slot, key: string): LockerCategory {
  if (isKitKey(key) || pinnyKit(key)) return "default";
  if (slot === "jersey") return jerseyGroup(key) ?? "platinum";
  if (isCosmeticTeam(key)) return "teams";
  if (isPremiumItem(slot, key)) return "premium";
  return slot === "court" ? "special" : "colors";
}

/**
 * Whether a name color or ring in Colors is a gradient: the locker shows the solids first, then the
 * gradients on rows of their own.
 */
export function isGradientItem(slot: "color" | "ring", key: string): boolean {
  return slot === "color" ? !!NAME_COLORS[key]?.gradient : !!RINGS[key]?.css.startsWith("conic");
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

/** An achievement's description as a locked tile's hint: its first sentence (what to do, not what it unlocks). */
export const unlockHint = (description: string): string =>
  /^[^.!?]*[.!?]?/.exec(description)?.[0]?.trim() || description;
