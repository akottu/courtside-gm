import type { CSSProperties } from "react";
import { JERSEY_AVATAR_PREFIX, NO_AVATAR } from "@/domain/players/jerseyAvatar";
import { jerseyColors } from "@/domain/players/jerseyColors";

/**
 * What a GM shows off: their picture (a photo, a legend's jersey, or
 * initials), a name color and an avatar ring. It all lives in
 * profiles.avatar_url, so it travels everywhere a picture already does
 * (leaderboards, standings, rankings) with no schema change:
 *
 *   "https://…", "jersey:23", "none"         a picture alone (older rows)
 *   'style:{"a":"jersey:23","c":"LAL","r":"gold"}'   picture plus extras
 *
 * Cosmetics are unlocked through achievements (src/domain/progression/achievements.ts).
 */

export interface ProfileStyle {
  /** The picture: a photo URL, "jersey:<id>", "none", or null for the sign-in photo. */
  avatar: string | null;
  /** A name color id (NAME_COLORS). */
  color?: string;
  /** An avatar ring id (RINGS). */
  ring?: string;
  /** A title: the id of an unlocked achievement, worn under the name. */
  title?: string;
}

const STYLE_PREFIX = "style:";

export function parseStyle(value: string | null | undefined): ProfileStyle {
  if (!value) return { avatar: null };
  if (!value.startsWith(STYLE_PREFIX)) return { avatar: value };
  try {
    const raw = JSON.parse(value.slice(STYLE_PREFIX.length)) as { a?: unknown; c?: unknown; r?: unknown; t?: unknown };
    return {
      avatar: typeof raw.a === "string" && raw.a ? raw.a : null,
      ...(typeof raw.c === "string" && NAME_COLORS[raw.c] ? { color: raw.c } : {}),
      ...(typeof raw.r === "string" && RINGS[raw.r] ? { ring: raw.r } : {}),
      ...(typeof raw.t === "string" && raw.t.length <= 40 ? { title: raw.t } : {}),
    };
  } catch {
    return { avatar: null };
  }
}

export function buildStyle(style: ProfileStyle): string | null {
  if (!style.color && !style.ring && !style.title) return style.avatar;
  return STYLE_PREFIX + JSON.stringify({ a: style.avatar ?? undefined, c: style.color, r: style.ring, t: style.title });
}

export const isJerseyAvatar = (a: string | null) => Boolean(a?.startsWith(JERSEY_AVATAR_PREFIX));
export { NO_AVATAR };

// ---------------------------------------------------------------------------
// Name colors: one per franchise, a gradient of its three jersey colors (body,
// outline, piping), each lightened just enough to read on the dark background,
// so teams that share a main color still look different. Plus two specials.
// ---------------------------------------------------------------------------

export interface NameColor {
  label: string;
  /** A solid color, or a CSS gradient for the specials. */
  css: string;
  gradient?: boolean;
  /** Coin cost to purchase (after achievement unlocks it). */
  cost: number;
}

/** The 30 franchises, keyed by current name; historical names map onto them. */
export const FRANCHISES: { id: string; team: string; city: string; color: string }[] = [
  { id: "ATL", team: "Hawks", city: "Atlanta", color: "#E03A3E" },
  { id: "BOS", team: "Celtics", city: "Boston", color: "#007A33" },
  { id: "BKN", team: "Nets", city: "Brooklyn", color: "#8A8D8F" },
  { id: "CHA", team: "Hornets", city: "Charlotte", color: "#00788C" },
  { id: "CHI", team: "Bulls", city: "Chicago", color: "#CE1141" },
  { id: "CLE", team: "Cavaliers", city: "Cleveland", color: "#860038" },
  { id: "DAL", team: "Mavericks", city: "Dallas", color: "#00538C" },
  { id: "DEN", team: "Nuggets", city: "Denver", color: "#FEC524" },
  { id: "DET", team: "Pistons", city: "Detroit", color: "#1D42BA" },
  { id: "GSW", team: "Warriors", city: "Golden State", color: "#FFC72C" },
  { id: "HOU", team: "Rockets", city: "Houston", color: "#CE1141" },
  { id: "IND", team: "Pacers", city: "Indiana", color: "#FDBB30" },
  { id: "LAC", team: "Clippers", city: "LA", color: "#C8102E" },
  { id: "LAL", team: "Lakers", city: "Los Angeles", color: "#FDB927" },
  { id: "MEM", team: "Grizzlies", city: "Memphis", color: "#5D76A9" },
  { id: "MIA", team: "Heat", city: "Miami", color: "#98002E" },
  { id: "MIL", team: "Bucks", city: "Milwaukee", color: "#00471B" },
  { id: "MIN", team: "Timberwolves", city: "Minnesota", color: "#78BE20" },
  { id: "NOP", team: "Pelicans", city: "New Orleans", color: "#B4975A" },
  { id: "NYK", team: "Knicks", city: "New York", color: "#F58426" },
  { id: "OKC", team: "Thunder", city: "Oklahoma City", color: "#007AC1" },
  { id: "ORL", team: "Magic", city: "Orlando", color: "#0077C0" },
  { id: "PHI", team: "76ers", city: "Philadelphia", color: "#006BB6" },
  { id: "PHX", team: "Suns", city: "Phoenix", color: "#E56020" },
  { id: "POR", team: "Trail Blazers", city: "Portland", color: "#E03A3E" },
  { id: "SAC", team: "Kings", city: "Sacramento", color: "#5A2D81" },
  { id: "SAS", team: "Spurs", city: "San Antonio", color: "#C4CED4" },
  { id: "TOR", team: "Raptors", city: "Toronto", color: "#CE1141" },
  { id: "UTA", team: "Jazz", city: "Utah", color: "#00A9B7" },
  { id: "WAS", team: "Wizards", city: "Washington", color: "#E31837" },
];

const HISTORICAL: Record<string, string> = {
  SuperSonics: "Thunder",
  Bullets: "Wizards",
  Royals: "Kings",
  Braves: "Clippers",
  Nationals: "76ers",
  Bobcats: "Hornets",
};

/** The franchise id for a team name ("SuperSonics/Thunder" and old names included). */
export function franchiseOf(team: string | null | undefined): string | null {
  if (!team) return null;
  const first = team.split("/")[0].trim();
  const name = HISTORICAL[first] ?? first;
  return FRANCHISES.find((f) => f.team === name)?.id ?? null;
}

// Mix toward white until the color has 4.5:1 contrast on the page background.
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}
function readable(hex: string, bg = "#0A0A0A"): string {
  const bgL = luminance(bg);
  let mix = 0;
  let out = hex;
  while (mix <= 1) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const m = (c: number) => Math.round(c + (255 - c) * mix);
    out = `#${[m(r), m(g), m(b)].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
    if ((luminance(out) + 0.05) / (bgL + 0.05) >= 4.5) return out.toUpperCase();
    mix += 0.05;
  }
  return out.toUpperCase();
}

function teamGradient(team: string): string {
  const { body, trim, inner } = jerseyColors([team]);
  const stops = [body, trim, inner ?? trim].map((c) => readable(c));
  return `linear-gradient(90deg,${stops[0]} 0%,${stops[0]} 30%,${stops[1]} 60%,${stops[2]} 100%)`;
}

export const NAME_COLORS: Record<string, NameColor> = {
  // --- 200 (franchise colors) ---
  ...Object.fromEntries(
    FRANCHISES.map((f) => [f.id, { label: f.team, css: teamGradient(f.team), gradient: true, cost: 200 }]),
  ),
  // --- 500 ---
  COMEBACK: {
    label: "Comeback Orange",
    css: "linear-gradient(90deg,#F97316,#FDBA74,#EA580C)",
    gradient: true,
    cost: 500,
  },
  DEVOTION: { label: "Devotion Pink", css: "#F472B6", cost: 500 },
  FROST: { label: "Frost Blue", css: "linear-gradient(90deg,#7DD3FC,#E0F2FE,#38BDF8)", gradient: true, cost: 500 },
  TOXIC: { label: "Toxic Green", css: "#4ADE80", cost: 500 },
  // --- 750 ---
  HOTRED: { label: "Hot Hand", css: "#EF4444", cost: 750 },
  ROYAL: { label: "Royal Purple", css: "linear-gradient(90deg,#A855F7,#E9D5FF,#7C3AED)", gradient: true, cost: 750 },
  MIDNIGHT: { label: "Midnight", css: "linear-gradient(90deg,#1E3A5F,#60A5FA,#1E3A5F)", gradient: true, cost: 750 },
  SUNSET: { label: "Sunset", css: "linear-gradient(90deg,#F97316,#EC4899,#8B5CF6)", gradient: true, cost: 750 },
  BLAZE: { label: "Blaze", css: "linear-gradient(90deg,#EF4444,#F59E0B,#EF4444)", gradient: true, cost: 750 },
  // --- 1000 ---
  GOLD: {
    label: "Championship gold",
    css: "linear-gradient(90deg,#F5D06F,#FFF1B8,#E0A526)",
    gradient: true,
    cost: 1000,
  },
  // --- 2000 ---
  PRISM: {
    label: "Prism",
    css: "linear-gradient(90deg,#F87171,#FBBF24,#34D399,#60A5FA,#C084FC)",
    gradient: true,
    cost: 2000,
  },
};

/** Inline style for a GM's name in their chosen color (empty if none). */
export function nameStyle(colorId: string | undefined): CSSProperties {
  const c = colorId ? NAME_COLORS[colorId] : undefined;
  if (!c) return {};
  if (!c.gradient) return { color: c.css };
  return { backgroundImage: c.css, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" };
}

// ---------------------------------------------------------------------------
// Avatar rings
// ---------------------------------------------------------------------------

export interface Ring {
  label: string;
  /** CSS background for the ring (drawn as a padded circle behind the avatar). */
  css: string;
  /** Coin cost to purchase (after achievement unlocks it). */
  cost: number;
}

export const RINGS: Record<string, Ring> = {
  // --- 300 ---
  bronze: { label: "Bronze", css: "linear-gradient(135deg,#B87333,#E3A06B,#8A5523)", cost: 300 },
  // --- 500 ---
  silver: { label: "Silver", css: "linear-gradient(135deg,#9CA3AF,#F3F4F6,#6B7280)", cost: 500 },
  coral: { label: "Coral", css: "linear-gradient(135deg,#FB7185,#FECDD3,#E11D48)", cost: 500 },
  mint: { label: "Mint", css: "linear-gradient(135deg,#6EE7B7,#D1FAE5,#10B981)", cost: 500 },
  slate: { label: "Slate", css: "linear-gradient(135deg,#475569,#94A3B8,#334155)", cost: 500 },
  // --- 750 ---
  ice: { label: "Ice", css: "linear-gradient(135deg,#7DD3FC,#E0F2FE,#38BDF8)", cost: 750 },
  amber: { label: "Amber", css: "linear-gradient(135deg,#F59E0B,#FEF3C7,#D97706)", cost: 750 },
  lavender: { label: "Lavender", css: "linear-gradient(135deg,#A78BFA,#EDE9FE,#7C3AED)", cost: 750 },
  // --- 1000 ---
  gold: { label: "Gold", css: "linear-gradient(135deg,#D4A017,#FFE58A,#B8860B)", cost: 1000 },
  flame: { label: "Flame", css: "conic-gradient(#F97316,#FACC15,#EF4444,#F97316,#FDBA74,#F97316)", cost: 1000 },
  lightning: { label: "Lightning", css: "linear-gradient(135deg,#FDE047,#FFFFFF,#60A5FA)", cost: 1000 },
  sapphire: { label: "Sapphire", css: "linear-gradient(135deg,#1D4ED8,#93C5FD,#1E3A8A)", cost: 1000 },
  ocean: { label: "Ocean", css: "linear-gradient(135deg,#0369A1,#7DD3FC,#0C4A6E)", cost: 1000 },
  cherry: { label: "Cherry", css: "linear-gradient(135deg,#BE123C,#FDA4AF,#9F1239)", cost: 1000 },
  // --- 1500 ---
  crown: { label: "Crown", css: "conic-gradient(#FACC15,#A855F7,#FACC15,#A855F7,#FACC15)", cost: 1500 },
  platinum: { label: "Platinum", css: "linear-gradient(135deg,#E5E7EB,#FFFFFF,#9CA3AF,#E5E7EB)", cost: 1500 },
  ruby: { label: "Ruby", css: "linear-gradient(135deg,#DC2626,#FCA5A5,#991B1B)", cost: 1500 },
  neon: { label: "Neon", css: "conic-gradient(#22D3EE,#A3E635,#F472B6,#22D3EE,#818CF8,#22D3EE)", cost: 1500 },
  amethyst: { label: "Amethyst", css: "linear-gradient(135deg,#7C3AED,#DDD6FE,#5B21B6)", cost: 1500 },
  toxic: { label: "Toxic", css: "conic-gradient(#22C55E,#86EFAC,#14532D,#22C55E,#4ADE80,#22C55E)", cost: 1500 },
  sunset: { label: "Sunset", css: "linear-gradient(135deg,#F97316,#EC4899,#8B5CF6)", cost: 1500 },
  rose_gold: { label: "Rose Gold", css: "linear-gradient(135deg,#E8B4B8,#FFF1F2,#C08B8B)", cost: 1500 },
  inferno: { label: "Inferno", css: "conic-gradient(#DC2626,#F97316,#FACC15,#F97316,#DC2626)", cost: 1500 },
  black_ice: { label: "Black Ice", css: "linear-gradient(135deg,#0F172A,#38BDF8,#0F172A)", cost: 1500 },
  magma: { label: "Magma", css: "linear-gradient(135deg,#7F1D1D,#EF4444,#FCD34D)", cost: 1500 },
  spirit: { label: "Team Spirit", css: "conic-gradient(#552583,#FDB927,#007A33,#CE1141,#1D428A,#552583)", cost: 1500 },
  // --- 2000 ---
  diamond: { label: "Diamond", css: "conic-gradient(#A5F3FC,#E0E7FF,#F0ABFC,#A5F3FC,#BAE6FD,#A5F3FC)", cost: 2000 },
  emerald: { label: "Emerald", css: "linear-gradient(135deg,#059669,#34D399,#065F46)", cost: 2000 },
  obsidian: { label: "Obsidian", css: "linear-gradient(135deg,#1F2937,#4B5563,#111827)", cost: 2000 },
  solar: { label: "Solar", css: "conic-gradient(#FACC15,#F97316,#EF4444,#FACC15,#FDE047,#FACC15)", cost: 2000 },
  aurora: { label: "Aurora", css: "conic-gradient(#34D399,#60A5FA,#A78BFA,#34D399,#2DD4BF,#34D399)", cost: 2000 },
  blood_moon: { label: "Blood Moon", css: "conic-gradient(#450A0A,#DC2626,#FCA5A5,#DC2626,#450A0A)", cost: 2000 },
  prism: { label: "Prism", css: "conic-gradient(#EF4444,#FBBF24,#34D399,#60A5FA,#C084FC,#EF4444)", cost: 2000 },
  // --- 2500 ---
  void: { label: "Void", css: "conic-gradient(#0F172A,#6366F1,#0F172A,#8B5CF6,#0F172A)", cost: 2500 },
  galaxy: { label: "Galaxy", css: "conic-gradient(#312E81,#7C3AED,#EC4899,#F59E0B,#312E81)", cost: 2500 },
  opal: { label: "Opal", css: "conic-gradient(#FDE68A,#C4B5FD,#99F6E4,#FBCFE8,#FDE68A)", cost: 2500 },
  celestial: { label: "Celestial", css: "conic-gradient(#1E3A5F,#FDE68A,#1E3A5F,#E0E7FF,#1E3A5F)", cost: 2500 },
  // --- 3000 ---
  rainbow: { label: "Rainbow", css: "conic-gradient(#EF4444,#F59E0B,#22C55E,#3B82F6,#A855F7,#EF4444)", cost: 3000 },
  hologram: { label: "Hologram", css: "conic-gradient(#F0ABFC,#67E8F9,#FDE047,#A3E635,#F0ABFC)", cost: 3000 },
  supernova: { label: "Supernova", css: "conic-gradient(#FEFCE8,#FDE047,#F97316,#EF4444,#FEFCE8)", cost: 3000 },
  phantom: { label: "Phantom", css: "conic-gradient(#111827,#6366F1,#EC4899,#111827,#818CF8,#111827)", cost: 3000 },
  eternal: { label: "Eternal", css: "conic-gradient(#FDE68A,#FFFFFF,#A5F3FC,#FFFFFF,#FDE68A)", cost: 3000 },
};
