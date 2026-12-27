import { jerseyAvatarPlayer } from "@/domain/players/jerseyAvatar";
import { JERSEYS } from "@/domain/players/jerseyIndex.generated";
import { COINS } from "./coins";
import { NAME_COLORS, RINGS, type ProfileStyle } from "./cosmetics";
import { NAME_TIER_BLURBS, SOLID_NAMES } from "./nameColors";
import { RING_TIER_BLURBS, ringOf, SOLID_RING_IDS } from "./ringStyles";
import { cosmeticTeamIndex, isCosmeticTeam } from "./franchises";
import { BANNER_TIER_BLURBS, BANNERS, bannerOf, SOLID_BANNER_IDS } from "./bannerStyles";
import { COURT_TIER_BLURBS, COURTS, courtOf, SOLID_COURT_IDS } from "./courtStyles";
import { isPremiumItem, PREMIUM_SECTIONS } from "./premiumCosmetics";
import { parseTierItem, SLOTS, TIER_BLURBS, tierPrice, type Slot, type Tier, type UpperTier } from "./cosmeticTiers";
import { isKitKey, kitKey, KITS, pinnyKit } from "./practiceKits";
import {
  avatarJerseyKey,
  COLOR_JERSEY_IDS,
  designedJerseyLabel,
  JERSEY_TIER_NAMES,
  jerseyKind,
  PREMIUM_JERSEY_IDS,
  TEAM_JERSEY_IDS,
} from "./jerseyKits";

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
 * Tier I's price of an item, or null if there's no such item for sale. A jersey by its group
 * (src/domain/players/jerseyCatalog); a name color, ring, banner or court by its kind (COINS.NAME_PRICES,
 * RING_PRICES, BANNER_PRICES, COURT_PRICES). The practice kits' defaults are everyone's and never sold.
 */
export function tierOnePrice(slot: Slot, key: string): number | null {
  if (isKitKey(key)) return null;
  if (slot === "jersey") return jerseyPrice(key, 1);
  if (!itemExists(slot, key)) return null;
  if (slot === "color") return namePrice(key, 1);
  if (slot === "ring") return ringPrice(key, 1);
  if (slot === "header") return bannerPrice(key, 1);
  return courtPrice(key, 1);
}

/** A jersey's price at a tier: a Colors, Teams or Premium jersey by its ramp, a Legend by its group's price times
 *  the tier's step. */
function jerseyPrice(key: string, tier: Tier): number | null {
  const kind = jerseyKind(key);
  if (!kind) return null;
  if (kind === "legend") return tierPrice(COINS.JERSEY_COSTS[jerseyGroup(key)!], tier);
  return COINS.JERSEY_PRICES[kind][tier - 1];
}

/** A name color's price at a tier, by its kind (null for a practice kit's, which is never sold). */
function namePrice(key: string, tier: Tier): number | null {
  const kind = NAME_COLORS[key]?.kind;
  return kind && kind !== "kit" ? COINS.NAME_PRICES[kind][tier - 1] : null;
}

/** A ring's price at a tier, by its kind (null for a practice kit's, which is never sold). */
function ringPrice(key: string, tier: Tier): number | null {
  const kind = ringOf(key)?.kind;
  return kind && kind !== "kit" ? COINS.RING_PRICES[kind][tier - 1] : null;
}

/** A banner's price at a tier, by its kind (null for a practice kit's, which is never sold). */
function bannerPrice(key: string, tier: Tier): number | null {
  const kind = bannerOf(key)?.kind;
  return kind && kind !== "kit" ? COINS.BANNER_PRICES[kind][tier - 1] : null;
}

/** A court's price at a tier, by its kind (null for a practice kit's, which is never sold). */
function courtPrice(key: string, tier: Tier): number | null {
  const kind = courtOf(key)?.kind;
  return kind && kind !== "kit" ? COINS.COURT_PRICES[kind][tier - 1] : null;
}

/** Whether a name color, ring, court or banner of that key exists. */
function itemExists(slot: Exclude<Slot, "jersey">, key: string): boolean {
  const has = (table: object) => Object.prototype.hasOwnProperty.call(table, key);
  switch (slot) {
    case "color":
      return has(NAME_COLORS);
    case "ring":
      return has(RINGS);
    case "court":
      return has(COURTS);
    case "header":
      return has(BANNERS);
  }
}

/** What a cosmetic id costs at its tier ("ring:SKY@2"), or null if it isn't one for sale. */
export function cosmeticPrice(id: string): number | null {
  const item = parseTierItem(id);
  if (!item) return null;
  const base = tierOnePrice(item.slot, item.key);
  if (base === null) return null;
  if (item.slot === "color") return namePrice(item.key, item.tier);
  if (item.slot === "ring") return ringPrice(item.key, item.tier);
  if (item.slot === "header") return bannerPrice(item.key, item.tier);
  if (item.slot === "court") return courtPrice(item.key, item.tier);
  return jerseyPrice(item.key, item.tier);
}

export interface WornItem {
  slot: Slot;
  /** The item's key in its table ("gold", "BOS", "kit-fog", a jersey's player id, "pinny:fog"): what's bought, and
   *  its tiers. */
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
  const jersey = avatarJerseyKey(style.avatar) ?? undefined;
  const labelOf = (key: string | undefined, table: Record<string, { label: string }>) =>
    key ? table[key]?.label : undefined;
  // Another number a legend wore is its own jersey ("12-lakers-8"), named with its number.
  const jerseyLabel = legend
    ? jersey?.includes("-")
      ? `${legend.name} #${legend.number}`
      : legend.name
    : jersey
      ? designedJerseyLabel(jersey)
      : undefined;
  const worn: Record<Slot, WornItem | null> = {
    jersey: pinny
      ? { slot: "jersey", key: style.avatar!, label: `${pinny.label} practice jersey`, tier: 1, default: true }
      : item("jersey", jersey, jerseyLabel, style.avatarTier),
    color: item("color", style.color, labelOf(style.color, NAME_COLORS), style.colorTier),
    ring: item("ring", style.ring, labelOf(style.ring, RINGS), style.ringTier),
    court: item("court", style.court, courtOf(style.court)?.label, style.courtTier),
    header: item("header", style.header, bannerOf(style.header)?.label, style.headerTier),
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
export type LockerCategory = "default" | "platinum" | "diamond" | "galaxy" | "colors" | "teams" | "premium" | "legends";

export const CATEGORY_LABELS: Record<LockerCategory, string> = {
  default: "Default",
  platinum: "Platinum",
  diamond: "Diamond",
  galaxy: "Galaxy",
  colors: "Colors",
  teams: "Teams",
  premium: "Premium",
  legends: "Legends",
};

export const SLOT_CATEGORIES: Record<Slot, readonly LockerCategory[]> = {
  jersey: ["default", "colors", "teams", "premium", "legends"],
  color: ["default", "colors", "teams", "premium"],
  ring: ["default", "colors", "teams", "premium"],
  court: ["default", "colors", "teams", "premium"],
  header: ["default", "colors", "teams", "premium"],
};

/** The category an item is shown under in its slot ("ring", "SKY" -> "colors"). */
export function itemCategory(slot: Slot, key: string): LockerCategory {
  if (isKitKey(key) || pinnyKit(key)) return "default";
  if (slot === "jersey") {
    const kind = jerseyKind(key);
    return kind === "legend" || !kind ? "legends" : kind;
  }
  if (isCosmeticTeam(key)) return "teams";
  if (isPremiumItem(slot, key)) return "premium";
  return "colors";
}

/**
 * The locker's grids: columns on a phone and on a wider screen. Every grid's
 * last row is topped up with blank tiles (emptyHooks) so it's never ragged.
 * The classes in the locker's components match these (tests/config/lockerGrids).
 */
export const LOCKER_GRIDS: Record<
  "jersey" | "jerseySolid" | "color" | "ring" | "ringSolid" | "court",
  { columns: [number, number] }
> = {
  jersey: { columns: [4, 8] },
  // The twelve Colors jerseys: two rows of six on a wide screen, three of four on a phone.
  jerseySolid: { columns: [4, 6] },
  color: { columns: [2, 4] },
  ring: { columns: [4, 8] },
  // The twelve solid rings: two rows of six on a wide screen, three of four on a phone.
  ringSolid: { columns: [4, 6] },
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

/**
 * A locker category's items in the order the locker shows them, as grids: the defaults in the kits' order;
 * Colors: the twelve solids (nameColors SOLID_NAMES); the teams A to Z; Premium in the gradients' order
 * (PREMIUM_SECTIONS).
 */
export function lockerItems(slot: Exclude<Slot, "jersey">, category: LockerCategory): string[][] {
  if (category === "default") return [KITS.map((k) => kitKey(k.id))];
  if (category === "legends") return [];
  if (category === "premium") return PREMIUM_SECTIONS[slot].map(([, ids]) => [...ids]);
  const table = { color: NAME_COLORS, ring: RINGS, court: COURTS, header: BANNERS }[slot];
  const ids = Object.keys(table).filter((id) => itemCategory(slot, id) === category);
  if (category === "teams") return [ids.sort((a, b) => cosmeticTeamIndex(a) - cosmeticTeamIndex(b))];
  // Names and rings: the solids in their order (nameColors SOLID_NAMES); no other category has any.
  if (slot === "color") return category === "colors" ? [SOLID_NAMES.map(([id]) => id)] : [];
  if (slot === "ring") return category === "colors" ? [[...SOLID_RING_IDS]] : [];
  if (slot === "header") return category === "colors" ? [[...SOLID_BANNER_IDS]] : [];
  return category === "colors" ? [[...SOLID_COURT_IDS]] : [];
}

/**
 * What an item's tier adds, in a few words, for the locker: by slot, by kind for names, rings and banners; a court's
 * tiers are the same five floors for every kind.
 */
export function tierBlurb(slot: Slot, key: string, tier: UpperTier): string {
  if (slot === "jersey") {
    const kind = jerseyKind(key);
    return kind ? JERSEY_TIER_NAMES[kind][tier] : "";
  }
  if (slot === "header") {
    const kind = bannerOf(key)?.kind;
    return kind && kind !== "kit" ? BANNER_TIER_BLURBS[kind][tier] : "";
  }
  if (slot === "court") return courtOf(key)?.kind === "kit" ? "" : COURT_TIER_BLURBS[tier];
  if (slot === "color") {
    const kind = NAME_COLORS[key]?.kind;
    return kind && kind !== "kit" ? NAME_TIER_BLURBS[kind][tier] : "";
  }
  if (slot === "ring") {
    const kind = ringOf(key)?.kind;
    return kind && kind !== "kit" ? RING_TIER_BLURBS[kind][tier] : "";
  }
  return TIER_BLURBS[slot][tier];
}

/**
 * The jersey tab's grids: Colors, Teams and Premium in their tables' order; Legends in three groups, Galaxy, Diamond
 * and Platinum, each best first (the jerseys' order).
 */
export function jerseyItems(category: LockerCategory): { group?: JerseyGroup; keys: string[] }[] {
  if (category === "colors") return [{ keys: [...COLOR_JERSEY_IDS] }];
  if (category === "teams") return [{ keys: [...TEAM_JERSEY_IDS] }];
  if (category === "premium") return [{ keys: [...PREMIUM_JERSEY_IDS] }];
  if (category !== "legends") return [];
  return (["galaxy", "diamond", "platinum"] as const).map((group) => ({
    group,
    keys: JERSEYS.filter((v) => jerseyGroupOf(v.rating) === group).map((v) => v.key),
  }));
}
