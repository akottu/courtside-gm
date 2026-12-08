import { jerseyColors } from "@/domain/players/jerseyColors";
import { COINS } from "./coins";
import { FRANCHISES } from "./franchises";

/**
 * Premium cosmetics: the expensive end of the shop, bought with coins alone
 * (no achievement first), for GMs sitting on big balances.
 *
 * - Rings and name colors in four matching sets. Each is bought at tier I
 *   and upgraded in place: II moves (the ring spins, the color flows), III
 *   also glows. Each step is paid on its own (2,000 + 5,000 + 10,000).
 * - Courts: the floor drawn behind a GM's roster in games and on their
 *   profile. Every franchise's at the first price, specials at the second,
 *   the Finals floor at the third.
 * - Headers: the banner across the top of a GM's profile. Every franchise's
 *   at the first price, moving ones at the second, the Spotlight at the third.
 *
 * Bought items are cosmetic ids in profiles.purchased_cosmetics:
 * "ring:dynasty", "ring:dynasty@2", "ring:dynasty@3", "color:eclipse@2",
 * "court:BOS", "header:aurora". What's worn lives in the style
 * (src/domain/progression/cosmetics.ts).
 */

export type Tier = 1 | 2 | 3;
export const TIERS: readonly Tier[] = [1, 2, 3];
export const TIER_NAMES: Record<Tier, string> = { 1: "I", 2: "II", 3: "III" };
/** What a tier costs on its own: buying I, or upgrading to II or III. */
export const tierCost = (tier: Tier): number => COINS.PREMIUM_TIERS[tier - 1];

export interface PremiumSet {
  label: string;
  /** The ring: a CSS background drawn behind the picture. */
  ring: string;
  /** The name color: a CSS gradient clipped to the text. */
  color: string;
  /** Tier III's glow. */
  glow: string;
}

/** Rings and name colors that go together, keyed the same for both. */
export const PREMIUM_SETS: Record<string, PremiumSet> = {
  dynasty: {
    label: "Dynasty",
    ring: "conic-gradient(#FACC15,#7C3AED,#FDE68A,#7C3AED,#FACC15)",
    color: "linear-gradient(90deg,#FACC15,#C084FC,#FDE68A,#A855F7,#FACC15)",
    glow: "#FACC15",
  },
  eclipse: {
    label: "Eclipse",
    ring: "conic-gradient(#0F172A,#F97316,#FDE68A,#0F172A,#EA580C,#0F172A)",
    color: "linear-gradient(90deg,#FB923C,#FDE68A,#F97316,#FBBF24,#FB923C)",
    glow: "#F97316",
  },
  glacier: {
    label: "Glacier",
    ring: "conic-gradient(#E0F2FE,#38BDF8,#FFFFFF,#0EA5E9,#E0F2FE)",
    color: "linear-gradient(90deg,#BAE6FD,#FFFFFF,#38BDF8,#E0F2FE,#BAE6FD)",
    glow: "#38BDF8",
  },
  voltage: {
    label: "Voltage",
    ring: "conic-gradient(#A3E635,#22D3EE,#F0ABFC,#A3E635,#22D3EE,#A3E635)",
    color: "linear-gradient(90deg,#A3E635,#22D3EE,#F0ABFC,#A3E635)",
    glow: "#22D3EE",
  },
};

// ---------------------------------------------------------------------------
// Courts
// ---------------------------------------------------------------------------

export type Floor = "maple" | "parquet" | "asphalt" | "ebony" | "neon";

export interface Court {
  label: string;
  cost: number;
  floor: Floor;
  /** The painted lane. */
  paint: string;
  /** Court lines. */
  lines: string;
  /** Center circle fill. */
  center: string;
  /** The lines glow (Neon). */
  glow?: boolean;
  /** Light sweeps across the floor (Finals). */
  shimmer?: boolean;
  /** The franchise, for a team court. */
  team?: string;
}

const [FIRST, SECOND, THIRD] = COINS.PREMIUM_TIERS;

export const COURTS: Record<string, Court> = {
  ...Object.fromEntries(
    FRANCHISES.map((f) => {
      const { trim } = jerseyColors([f.team]);
      const court: Court = {
        label: f.team,
        cost: FIRST,
        floor: f.id === "BOS" ? "parquet" : "maple",
        paint: f.color,
        lines: "#FFFFFF",
        center: trim,
        team: f.id,
      };
      return [f.id, court];
    }),
  ),
  blacktop: {
    label: "Blacktop",
    cost: SECOND,
    floor: "asphalt",
    paint: "#3F3F46",
    lines: "#F5F5F5",
    center: "#52525B",
  },
  midnight: { label: "Midnight", cost: SECOND, floor: "ebony", paint: "#0A0A0A", lines: "#D4A017", center: "#1C1917" },
  neon: {
    label: "Neon",
    cost: SECOND,
    floor: "neon",
    paint: "#1E1B4B",
    lines: "#22D3EE",
    center: "#701A75",
    glow: true,
  },
  finals: {
    label: "The Finals",
    cost: THIRD,
    floor: "maple",
    paint: "#B8860B",
    lines: "#FFE58A",
    center: "#1C1917",
    shimmer: true,
  },
};

// ---------------------------------------------------------------------------
// Headers
// ---------------------------------------------------------------------------

export interface Header {
  label: string;
  cost: number;
  /** CSS background. */
  css: string;
  /** The background drifts sideways (drawn twice as wide). */
  flow?: boolean;
  /** A light sweeps across it. */
  sweep?: boolean;
}

function teamBanner(team: string): string {
  const { body, trim, inner } = jerseyColors([team]);
  return `linear-gradient(115deg,${body} 0%,${body} 58%,${trim} 58%,${trim} 66%,${inner ?? trim} 66%,${inner ?? trim} 72%,${body} 72%)`;
}

export const HEADERS: Record<string, Header> = {
  ...Object.fromEntries(FRANCHISES.map((f) => [f.id, { label: f.team, cost: FIRST, css: teamBanner(f.team) }])),
  aurora: {
    label: "Aurora",
    cost: SECOND,
    css: "linear-gradient(90deg,#064E3B,#0EA5E9,#7C3AED,#10B981,#064E3B)",
    flow: true,
  },
  sunset: {
    label: "Sunset Strip",
    cost: SECOND,
    css: "linear-gradient(90deg,#7C2D12,#F97316,#EC4899,#7C3AED,#7C2D12)",
    flow: true,
  },
  arena: {
    label: "Arena Lights",
    cost: SECOND,
    css: "linear-gradient(90deg,#020617,#1E3A8A,#020617,#312E81,#020617)",
    flow: true,
  },
  spotlight: {
    label: "Spotlight",
    cost: THIRD,
    css: "linear-gradient(120deg,#1C1917,#78350F 40%,#D4A017 50%,#78350F 60%,#1C1917)",
    sweep: true,
  },
};

// ---------------------------------------------------------------------------
// Buying
// ---------------------------------------------------------------------------

/** "ring:dynasty@2" -> { type: "ring", key: "dynasty", tier: 2 }. */
function parseItem(id: string): { type: string; key: string; tier: Tier } | null {
  const m = /^(ring|color|court|header):([A-Za-z_]+)(?:@([23]))?$/.exec(id);
  if (!m) return null;
  const tier = (m[3] ? Number(m[3]) : 1) as Tier;
  if ((m[1] === "court" || m[1] === "header") && tier !== 1) return null;
  return { type: m[1], key: m[2], tier };
}

/** The price of a premium item, or null if it isn't one. */
export function premiumCost(id: string): number | null {
  const item = parseItem(id);
  if (!item) return null;
  if (item.type === "ring" || item.type === "color") return PREMIUM_SETS[item.key] ? tierCost(item.tier) : null;
  if (item.type === "court") return COURTS[item.key]?.cost ?? null;
  return HEADERS[item.key]?.cost ?? null;
}

/** The item a premium item needs first: an upgrade needs the tier below it. */
export function premiumNeeds(id: string): string | null {
  const item = parseItem(id);
  if (!item || item.tier === 1) return null;
  return `${item.type}:${item.key}${item.tier === 3 ? "@2" : ""}`;
}

/** The cosmetic id for a set's tier ("ring:dynasty", "ring:dynasty@2"). */
export const tierItem = (type: "ring" | "color", key: string, tier: Tier): string =>
  `${type}:${key}${tier === 1 ? "" : `@${tier}`}`;

/** The highest tier of a set's ring or color owned (0 for none). */
export function ownedTier(type: "ring" | "color", key: string, owned: readonly string[]): 0 | Tier {
  for (const tier of [3, 2, 1] as Tier[]) if (owned.includes(tierItem(type, key, tier))) return tier;
  return 0;
}
