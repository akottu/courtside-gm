import { COSMETIC_TEAMS, cosmeticTeamLook, RETRO_TEAMS } from "./franchises";
import { type Slot } from "./cosmeticTiers";
import { kitHeaderCss, kitKey, KITS } from "./practiceKits";
import { COLOR_FAMILIES, FAMILY_SHADES, type ColorFamily } from "./colorFamilies";

/**
 * Premium cosmetics: the expensive end of the shop, bought with coins alone
 * (no achievement first), for GMs sitting on big balances.
 *
 * - Rings and name colors in four matching sets. Each is bought at tier I
 *   and upgraded in place through five tiers (src/domain/progression/cosmeticTiers),
 *   each step paid on its own (COINS.PREMIUM_PRICES).
 * - Courts: the floor drawn behind a GM's roster in games and on their
 *   profile, each with its own wood, lane, center mark and city band. Every
 *   franchise's at the first price, specials at the second, the Finals
 *   floor at the third; four more are earned first (a win streak, Daily
 *   Draft themes) and then bought.
 * - Headers: the banner across the top of a GM's profile. Every franchise's
 *   at the first price, moving ones at the second, the Spotlight at the third.
 *
 * Courts and headers have tiers II to V too, like every cosmetic
 * (src/domain/progression/cosmeticTiers.ts).
 *
 * Bought items are cosmetic ids in profiles.purchased_cosmetics:
 * "ring:dynasty", "ring:dynasty@2", "ring:dynasty@3", "color:eclipse@2",
 * "court:BOS", "court:BOS@2", "header:aurora". What's worn lives in the style
 * (src/domain/progression/cosmetics.ts).
 */

export { TIERS, TIER_NAMES, tierItem, ownedTier, type Tier } from "./cosmeticTiers";

// ---------------------------------------------------------------------------
// Courts
// ---------------------------------------------------------------------------

/** The boards: woods and stains, and the specials' surfaces. */
export type Floor =
  | "gold"
  | "maple"
  | "blonde"
  | "walnut"
  | "cream"
  | "grey"
  | "parquet"
  | "herringbone"
  | "marble"
  | "asphalt"
  | "ebony"
  | "neon"
  // The Premium courts' own surfaces.
  | "confetti"
  | "sportcourt"
  | "lava"
  | "led"
  | "starfield"
  | "walnutHerringbone"
  | "carrara";
/** How the lane is painted, in the paint and trim colors. */
export type PaintStyle =
  | "solid"
  | "gradient"
  | "stripes"
  | "pinstripes"
  | "checker"
  | "honeycomb"
  | "dots"
  | "chevron"
  | "rays"
  | "outline"
  /** Upright bars of the two colors, like a flag's stripes. */
  | "bars"
  /** Small stars of the second color. */
  | "stars"
  /** Stone with veins of the second color running through it. */
  | "veins";
/** The center-court mark. */
export type CenterShape =
  | "circle"
  | "double"
  | "diamond"
  | "star"
  | "hex"
  | "shield"
  | "crown"
  | "sunburst"
  | "mountain"
  | "claw"
  | "ball"
  | "flame";

export interface Court {
  label: string;
  floor: Floor;
  /** The lane's main color. */
  paint: string;
  /** Its second color: the lane's inner stroke and pattern, the center mark's detail. */
  trim: string;
  paintStyle: PaintStyle;
  /** Court lines. */
  lines: string;
  /** The center mark's fill. */
  center: string;
  centerShape: CenterShape;
  /** The out-of-bounds band around the court, and what's written on it (a pattern over the color, if any). */
  apron?: { color: string; text: string; pattern?: string };
  /** The lines glow (Neon). */
  glow?: boolean;
  /** Light sweeps across the floor. */
  shimmer?: boolean;
  /** The franchise, for a team court. */
  team?: string;
  /** A Premium court's story, told an act at a time from tier III (src/domain/progression/cosmeticTiers courtTierShow). */
  story?: CourtStory;
}

/** The Premium courts' stories, each named for its court. */
export type CourtStory =
  | "ring-season"
  | "usa"
  | "theme-park"
  | "rucker"
  | "heat-check"
  | "all-star"
  | "gold"
  | "midnight"
  | "hall-of-fame"
  | "finals"
  | "blacktop"
  | "marble";

const W = "#FFFFFF";

/**
 * Each franchise's floor: its wood, a solid lane in its colors, its center mark, and its city on the
 * band around the court. Kept simple on purpose; nothing busy.
 */
const TEAM_COURTS: Record<string, Omit<Court, "label" | "team">> = {
  ATL: {
    floor: "blonde",
    paint: "#C8102E",
    trim: "#C1D32F",
    paintStyle: "solid",
    lines: W,
    center: "#C8102E",
    centerShape: "double",
    apron: { color: "#000000", text: "ATLANTA" },
  },
  BOS: {
    floor: "parquet",
    paint: "#007A33",
    trim: "#BA9653",
    paintStyle: "solid",
    lines: W,
    center: "#007A33",
    centerShape: "double",
    apron: { color: "#007A33", text: "BOSTON" },
  },
  BKN: {
    floor: "grey",
    paint: "#000000",
    trim: W,
    paintStyle: "solid",
    lines: W,
    center: "#000000",
    centerShape: "circle",
    apron: { color: "#000000", text: "BROOKLYN" },
  },
  CHA: {
    floor: "maple",
    paint: "#00788C",
    trim: "#1D1160",
    paintStyle: "solid",
    lines: W,
    center: "#1D1160",
    centerShape: "hex",
    apron: { color: "#1D1160", text: "CHARLOTTE" },
  },
  CHI: {
    floor: "maple",
    paint: "#CE1141",
    trim: "#000000",
    paintStyle: "solid",
    lines: W,
    center: "#CE1141",
    centerShape: "double",
    apron: { color: "#000000", text: "CHICAGO" },
  },
  CLE: {
    floor: "walnut",
    paint: "#860038",
    trim: "#041E42",
    paintStyle: "solid",
    lines: "#FDBB30",
    center: "#860038",
    centerShape: "shield",
    apron: { color: "#041E42", text: "CLEVELAND" },
  },
  DAL: {
    floor: "blonde",
    paint: "#00538C",
    trim: "#002B5E",
    paintStyle: "solid",
    lines: W,
    center: "#B8C4CA",
    centerShape: "shield",
    apron: { color: "#002B5E", text: "DALLAS" },
  },
  DEN: {
    floor: "maple",
    paint: "#0E2240",
    trim: "#FEC524",
    paintStyle: "solid",
    lines: W,
    center: "#0E2240",
    centerShape: "mountain",
    apron: { color: "#0E2240", text: "DENVER" },
  },
  DET: {
    floor: "maple",
    paint: "#1D42BA",
    trim: "#C8102E",
    paintStyle: "solid",
    lines: W,
    center: "#C8102E",
    centerShape: "circle",
    apron: { color: "#C8102E", text: "DETROIT" },
  },
  GSW: {
    floor: "blonde",
    paint: "#1D428A",
    trim: "#FFC72C",
    paintStyle: "solid",
    lines: W,
    center: "#FFC72C",
    centerShape: "circle",
    apron: { color: "#1D428A", text: "SAN FRANCISCO" },
  },
  HOU: {
    floor: "maple",
    paint: "#CE1141",
    trim: "#C4CED4",
    paintStyle: "solid",
    lines: W,
    center: "#CE1141",
    centerShape: "flame",
    apron: { color: "#000000", text: "HOUSTON" },
  },
  IND: {
    floor: "maple",
    paint: "#002D62",
    trim: "#FDBB30",
    paintStyle: "solid",
    lines: W,
    center: "#FDBB30",
    centerShape: "circle",
    apron: { color: "#002D62", text: "INDIANA" },
  },
  LAC: {
    floor: "blonde",
    paint: "#1D428A",
    trim: "#C8102E",
    paintStyle: "solid",
    lines: W,
    center: "#C8102E",
    centerShape: "ball",
    apron: { color: "#1D428A", text: "LOS ANGELES" },
  },
  LAL: {
    floor: "maple",
    paint: "#FDB927",
    trim: "#552583",
    paintStyle: "solid",
    lines: W,
    center: "#552583",
    centerShape: "double",
    apron: { color: "#552583", text: "LOS ANGELES" },
  },
  MEM: {
    floor: "walnut",
    paint: "#12173F",
    trim: "#5D76A9",
    paintStyle: "solid",
    lines: "#5D76A9",
    center: "#12173F",
    centerShape: "diamond",
    apron: { color: "#12173F", text: "MEMPHIS" },
  },
  MIA: {
    floor: "maple",
    paint: "#F9A1BC",
    trim: "#41B6E6",
    paintStyle: "solid",
    lines: W,
    center: "#000000",
    centerShape: "sunburst",
    apron: { color: "#000000", text: "MIAMI" },
  },
  MIL: {
    floor: "cream",
    paint: "#00471B",
    trim: "#EEE1C6",
    paintStyle: "solid",
    lines: "#00471B",
    center: "#00471B",
    centerShape: "circle",
    apron: { color: "#00471B", text: "MILWAUKEE" },
  },
  MIN: {
    floor: "maple",
    paint: "#0C2340",
    trim: "#78BE20",
    paintStyle: "solid",
    lines: W,
    center: "#236192",
    centerShape: "star",
    apron: { color: "#0C2340", text: "MINNESOTA" },
  },
  NOP: {
    floor: "maple",
    paint: "#0C2340",
    trim: "#B4975A",
    paintStyle: "solid",
    lines: W,
    center: "#C8102E",
    centerShape: "ball",
    apron: { color: "#B4975A", text: "NEW ORLEANS" },
  },
  NYK: {
    floor: "blonde",
    paint: "#006BB6",
    trim: "#F58426",
    paintStyle: "solid",
    lines: W,
    center: "#F58426",
    centerShape: "circle",
    apron: { color: "#006BB6", text: "NEW YORK" },
  },
  OKC: {
    floor: "maple",
    paint: "#007AC1",
    trim: "#EF3B24",
    paintStyle: "solid",
    lines: W,
    center: "#002D62",
    centerShape: "circle",
    apron: { color: "#002D62", text: "OKLAHOMA CITY" },
  },
  ORL: {
    floor: "maple",
    paint: "#0077C0",
    trim: "#000000",
    paintStyle: "solid",
    lines: W,
    center: "#000000",
    centerShape: "star",
    apron: { color: "#000000", text: "ORLANDO" },
  },
  PHI: {
    floor: "maple",
    paint: "#006BB6",
    trim: W,
    paintStyle: "solid",
    lines: W,
    center: "#ED174C",
    centerShape: "double",
    apron: { color: "#ED174C", text: "PHILADELPHIA" },
  },
  PHX: {
    floor: "maple",
    paint: "#1D1160",
    trim: "#E56020",
    paintStyle: "solid",
    lines: W,
    center: "#E56020",
    centerShape: "sunburst",
    apron: { color: "#000000", text: "PHOENIX" },
  },
  POR: {
    floor: "maple",
    paint: "#000000",
    trim: "#E03A3E",
    paintStyle: "solid",
    lines: W,
    center: "#E03A3E",
    centerShape: "circle",
    apron: { color: "#000000", text: "PORTLAND" },
  },
  SAC: {
    floor: "maple",
    paint: "#5A2D81",
    trim: "#63727A",
    paintStyle: "solid",
    lines: W,
    center: "#5A2D81",
    centerShape: "crown",
    apron: { color: "#5A2D81", text: "SACRAMENTO" },
  },
  SAS: {
    floor: "grey",
    paint: "#000000",
    trim: "#C4CED4",
    paintStyle: "solid",
    lines: W,
    center: "#C4CED4",
    centerShape: "star",
    apron: { color: "#000000", text: "SAN ANTONIO" },
  },
  TOR: {
    floor: "maple",
    paint: "#CE1141",
    trim: "#000000",
    paintStyle: "solid",
    lines: W,
    center: "#CE1141",
    centerShape: "claw",
    apron: { color: "#000000", text: "TORONTO" },
  },
  UTA: {
    floor: "blonde",
    paint: "#000000",
    trim: "#F9A01B",
    paintStyle: "solid",
    lines: W,
    center: "#F9A01B",
    centerShape: "mountain",
    apron: { color: "#000000", text: "UTAH" },
  },
  WAS: {
    floor: "maple",
    paint: "#002B5C",
    trim: "#E31837",
    paintStyle: "solid",
    lines: W,
    center: "#E31837",
    centerShape: "star",
    apron: { color: "#002B5C", text: "WASHINGTON" },
  },
};

/** A retro team's court: plain maple, a solid lane in its colors, its city on the band. */
function retroCourt(id: string): Omit<Court, "label" | "team"> {
  const r = RETRO_TEAMS.find((x) => x.id === id)!;
  return {
    floor: "maple",
    paint: r.look.body,
    trim: r.look.trim,
    paintStyle: "solid",
    lines: W,
    center: r.look.trim,
    centerShape: "circle",
    apron: { color: r.look.body, text: r.city.toUpperCase() },
  };
}

/**
 * The Colors courts: a solid court for each of the rings' color families (their main shade) and black. Each also
 * unlocks its color for building courts of your own (src/domain/progression/cosmeticMixes). [family, color].
 */
export type CourtFamily = ColorFamily | "black";
export const COLOR_COURTS: [CourtFamily, string][] = [
  ...COLOR_FAMILIES.map((f): [CourtFamily, string] => [f, FAMILY_SHADES[f][1]]),
  ["black", "#18181B"],
];

/** Each Colors court's family ("court-red" -> "red"), in the order the tab shows them. */
export const COURT_FAMILY: Record<string, CourtFamily> = Object.fromEntries(
  COLOR_COURTS.map(([family]) => [`court-${family}`, family]),
);

/** The court styles a GM builds in (cosmeticMixes), as the items bought: a sample of each. */
const MIX_COURT_STYLES: Record<string, Court> = Object.fromEntries(
  (
    [
      ["solid", "Solid lane", "solid"],
      ["fade", "Fading lane", "gradient"],
      ["stripes", "Striped lane", "stripes"],
      ["checker", "Checked lane", "checker"],
    ] as const
  ).map(([style, label, paintStyle]) => [
    `mix-${style}`,
    {
      label: `Custom ${label.toLowerCase()}`,
      floor: "maple",
      paint: "#2563EB",
      trim: paintStyle === "gradient" ? "#1E3A8A" : "#F4F4F5",
      paintStyle,
      lines: W,
      center: "#DC2626",
      centerShape: "circle",
      apron: { color: "#1E3A8A", text: "" },
    } satisfies Court,
  ]),
);

export const COURTS: Record<string, Court> = {
  // The practice kits' defaults: a plain maple gym, the lane in the kit's color. Free, everyone's.
  ...Object.fromEntries(
    KITS.map((k) => [
      kitKey(k.id),
      {
        label: k.label,
        floor: "maple",
        paint: k.lane ?? k.base,
        trim: k.lane ?? k.base,
        paintStyle: "solid",
        lines: W,
        center: k.lane ?? k.base,
        centerShape: "circle",
        // A blank band around the floor in the kit's color.
        apron: { color: k.lane ?? k.base, text: "" },
      } satisfies Court,
    ]),
  ),
  ...Object.fromEntries(
    COSMETIC_TEAMS.map((t) => [
      t.id,
      { ...(TEAM_COURTS[t.id] ?? retroCourt(t.id)), label: t.team, team: t.id } satisfies Court,
    ]),
  ),
  // The Premium courts, easiest to earn first: each a surface, lane, mark and band of its own.
  "ring-season": {
    label: "Ring Season",
    floor: "walnut",
    paint: "#4C1D95",
    trim: "#D4A017",
    paintStyle: "rays",
    lines: "#FDE68A",
    center: "#D4A017",
    centerShape: "double",
    apron: { color: "#2E1065", text: "CHAMPIONS" },
    story: "ring-season",
  },
  usa: {
    label: "Team USA",
    floor: "maple",
    paint: "#B31942",
    trim: "#FFFFFF",
    paintStyle: "bars",
    lines: W,
    center: "#0A3161",
    centerShape: "star",
    apron: {
      color: "#0A3161",
      text: "USA",
      pattern: "radial-gradient(rgba(255,255,255,.55) 0.8px,transparent 1.3px) 50% 2px/9px 9px",
    },
    story: "usa",
  },
  "theme-park": {
    label: "Theme Park",
    floor: "confetti",
    paint: "#7C3AED",
    trim: "#FACC15",
    paintStyle: "stripes",
    lines: "#DB2777",
    center: "#0EA5E9",
    centerShape: "sunburst",
    apron: { color: "#0EA5E9", text: "THEME PARK" },
    story: "theme-park",
  },
  rucker: {
    label: "Rucker Park",
    floor: "sportcourt",
    paint: "#15803D",
    trim: "#FACC15",
    paintStyle: "solid",
    lines: W,
    center: "#15803D",
    centerShape: "circle",
    apron: { color: "#14532D", text: "HARLEM" },
    story: "rucker",
  },
  "heat-check": {
    label: "Heat Check",
    floor: "lava",
    paint: "#DC2626",
    trim: "#FACC15",
    paintStyle: "gradient",
    lines: "#FB923C",
    center: "#7F1D1D",
    centerShape: "flame",
    apron: { color: "#450A0A", text: "ON FIRE" },
    glow: true,
    story: "heat-check",
  },
  "all-star": {
    label: "All-Star",
    floor: "led",
    paint: "#1D428A",
    trim: "#C8102E",
    paintStyle: "gradient",
    lines: "#7DD3FC",
    center: "#C8102E",
    centerShape: "star",
    apron: { color: "#0B1026", text: "ALL-STAR" },
    glow: true,
    story: "all-star",
  },
  gold: {
    label: "Gold Rush",
    floor: "gold",
    paint: "#1C1917",
    trim: "#FDE68A",
    paintStyle: "pinstripes",
    lines: "#FFF7D6",
    center: "#1C1917",
    centerShape: "crown",
    apron: { color: "#1C1917", text: "GOLD RUSH" },
    shimmer: true,
    story: "gold",
  },
  midnight: {
    label: "Midnight",
    floor: "starfield",
    paint: "#312E81",
    trim: "#C4B5FD",
    paintStyle: "stars",
    lines: "#E0E7FF",
    center: "#1E1B4B",
    centerShape: "diamond",
    apron: { color: "#05050F", text: "MIDNIGHT" },
    story: "midnight",
  },
  "hall-of-fame": {
    label: "Hall of Fame",
    floor: "walnutHerringbone",
    paint: "#14532D",
    trim: "#D4A017",
    paintStyle: "pinstripes",
    lines: "#E8C468",
    center: "#14532D",
    centerShape: "crown",
    apron: { color: "#052E16", text: "HALL OF FAME" },
    story: "hall-of-fame",
  },
  finals: {
    label: "The Finals",
    floor: "blonde",
    paint: "#0B1B3F",
    trim: "#D4A017",
    paintStyle: "gradient",
    lines: "#0B1B3F",
    center: "#0B1B3F",
    centerShape: "sunburst",
    apron: { color: "#0B1B3F", text: "THE FINALS" },
    shimmer: true,
    story: "finals",
  },
  blacktop: {
    label: "Blacktop",
    floor: "asphalt",
    paint: "#27272A",
    trim: "#F59E0B",
    paintStyle: "outline",
    lines: "#F5F5F5",
    center: "#F97316",
    centerShape: "ball",
    apron: { color: "#18181B", text: "BLACKTOP" },
    story: "blacktop",
  },
  marble: {
    label: "Marble",
    floor: "carrara",
    paint: "#0B0B0B",
    trim: "#D4A017",
    paintStyle: "veins",
    lines: "#B8860B",
    center: "#0B0B0B",
    centerShape: "diamond",
    apron: { color: "#0B0B0B", text: "MARBLE" },
    shimmer: true,
    glow: true,
    story: "marble",
  },
  // The Colors courts: a maple gym with the lane, center and band in one color.
  ...Object.fromEntries(
    COLOR_COURTS.map(([family, color]) => [
      `court-${family}`,
      {
        label: family[0].toUpperCase() + family.slice(1),
        floor: "maple",
        paint: color,
        trim: color,
        paintStyle: "solid",
        lines: W,
        center: color,
        centerShape: "circle",
        apron: { color, text: "" },
      } satisfies Court,
    ]),
  ),
  ...MIX_COURT_STYLES,
};

// ---------------------------------------------------------------------------
// Headers
// ---------------------------------------------------------------------------

export interface Header {
  label: string;
  /** CSS background. */
  css: string;
  /** The background drifts sideways (drawn twice as wide). */
  flow?: boolean;
  /** A light sweeps across it. */
  sweep?: boolean;
  /** A plain color or gradient band (the locker's Colors), not a team's or a premium one. */
  plain?: boolean;
}

/**
 * The Colors banners: a solid banner for each of the rings' color families (their main shade) and black. Each also
 * unlocks its color for building banners of your own (src/domain/progression/cosmeticMixes).
 */
export type BannerFamily = ColorFamily | "black";
export const COLOR_HEADERS: [BannerFamily, string][] = [
  ...COLOR_FAMILIES.map((f): [BannerFamily, string] => [f, FAMILY_SHADES[f][1]]),
  ["black", "#18181B"],
];

/** Each Colors banner's family ("band-red" -> "red"), in the order the tab shows them. */
export const HEADER_FAMILY: Record<string, BannerFamily> = Object.fromEntries(
  COLOR_HEADERS.map(([family]) => [`band-${family}`, family]),
);

/** The Colors banners; the banner styles a GM builds in (cosmeticMixes), as the items bought, a sample of each;
 *  then the flowing Drift ones (Premium). */
const HEADER_COLORS: Record<string, Header> = {
  ...Object.fromEntries(
    COLOR_HEADERS.map(([family, css]) => [
      `band-${family}`,
      { label: family[0].toUpperCase() + family.slice(1), css, plain: true },
    ]),
  ),
  "mix-fade": { label: "Custom fade", css: "linear-gradient(120deg,#1E3A8A,#2563EB)", plain: true },
  "mix-blend": { label: "Custom blend", css: "linear-gradient(120deg,#2563EB,#7C3AED)", plain: true },
  "mix-blend3": { label: "Custom three-color", css: "linear-gradient(120deg,#DC2626,#EA580C,#EAB308)", plain: true },
  "mix-stripes": {
    label: "Custom stripes",
    css: "linear-gradient(115deg,#2563EB 0%,#2563EB 58%,#F4F4F5 58%,#F4F4F5 66%,#DC2626 66%,#DC2626 72%,#2563EB 72%)",
    plain: true,
  },
  // Flowing gradients: the colors drift across from tier I (each starts and ends on one color, so it loops).
  "band-lagoon": {
    label: "Deep Sea",
    css: "linear-gradient(90deg,#042F2E,#0E7490,#0F766E,#1D4ED8,#042F2E)",
    flow: true,
  },
  "band-lava": {
    label: "Lava Drift",
    css: "linear-gradient(90deg,#450A0A,#B91C1C,#EA580C,#9A3412,#450A0A)",
    flow: true,
  },
  "band-dusk": {
    label: "City Lights",
    css: "linear-gradient(90deg,#1E1B4B,#6D28D9,#BE185D,#4C1D95,#1E1B4B)",
    flow: true,
  },
  "band-meadow": {
    label: "Wildflower",
    css: "linear-gradient(90deg,#052E16,#15803D,#A16207,#166534,#052E16)",
    flow: true,
  },
};

function teamBanner(id: string): string {
  const { body, trim, inner } = cosmeticTeamLook(id);
  return `linear-gradient(115deg,${body} 0%,${body} 58%,${trim} 58%,${trim} 66%,${inner} 66%,${inner} 72%,${body} 72%)`;
}

export const HEADERS: Record<string, Header> = {
  // The practice kits' defaults: a dark band lightly tinted. Free, everyone's.
  ...Object.fromEntries(KITS.map((k) => [kitKey(k.id), { label: k.label, css: kitHeaderCss(k) }])),
  ...Object.fromEntries(COSMETIC_TEAMS.map((t) => [t.id, { label: t.team, css: teamBanner(t.id) }])),
  ...HEADER_COLORS,
  aurora: {
    label: "Polar Lights",
    css: "linear-gradient(90deg,#064E3B,#0EA5E9,#7C3AED,#10B981,#064E3B)",
    flow: true,
  },
  sunset: {
    label: "Sunset Strip",
    css: "linear-gradient(90deg,#7C2D12,#F97316,#EC4899,#7C3AED,#7C2D12)",
    flow: true,
  },
  arena: {
    label: "Arena Lights",
    css: "linear-gradient(90deg,#020617,#1E3A8A,#020617,#312E81,#020617)",
    flow: true,
  },
  spotlight: {
    label: "Spotlight",
    css: "linear-gradient(120deg,#1C1917,#78350F 40%,#D4A017 50%,#78350F 60%,#1C1917)",
    sweep: true,
  },
};

/**
 * Each Premium banner's scene, told a layer at a time from tier II (src/components/ui/bannerScenes): what II, III,
 * IV and V add. None borrows the other banners' decorations.
 */
export const BANNER_SCENES: Record<string, [string, string, string, string]> = {
  "band-lava": ["magma veins glow", "bubbles pop", "embers rise", "a river of lava"],
  "band-dusk": ["the sun goes down", "a city skyline", "stars come out", "shooting stars"],
  "band-lagoon": ["light ripples through", "bubbles", "a school of fish", "a manta ray"],
  "band-meadow": ["grass sways", "fireflies", "butterflies", "petals on the breeze"],
  sunset: ["a striped retro sun", "a neon grid", "palm trees", "birds heading home"],
  arena: ["the ribbon board scrolls", "lasers", "fireworks", "flame jets"],
  spotlight: ["velvet curtains", "gold dust", "marquee lights", "a starburst"],
  aurora: ["northern lights", "stars", "snow", "peaks and pines"],
};

// ---------------------------------------------------------------------------
// Buying
// ---------------------------------------------------------------------------

/**
 * The Premium sets: sixteen looks, each a name color, a ring, a banner and a court of the same name, all four
 * unlocked by one achievement (src/domain/progression/achievements PREMIUM_UNLOCKS) and bought together: buying any
 * one of them, at any tier, gets all four at that tier (src/domain/progression/lockerSlots purchasePieces).
 * Easiest to earn first, and so plainest first. `colors` are the look's own, brightest first.
 */
export interface PremiumSet {
  key: string;
  label: string;
  /** The achievement that unlocks all four. */
  achievement: string;
  /** The name color's and the ring's ids (older ones kept theirs). */
  color: string;
  ring: string;
  colors: string[];
  /** The set's court: its floor, how its lane is painted, its center mark, and a band darker than its colors. */
  court: {
    /** The band's lettering, when the set's name is too long for it. */
    apron?: string;
    floor: Floor;
    paintStyle: PaintStyle;
    centerShape: CenterShape;
    band: string;
    lines: string;
    glow?: true;
    shimmer?: true;
  };
}
export const PREMIUM_SETS: PremiumSet[] = [
  {
    key: "spirit",
    label: "Team Spirit",
    achievement: "chem-full",
    color: "spirit",
    ring: "spirit",
    colors: ["#FDB927", "#CE1141", "#1D428A", "#007A33", "#552583"],
    court: { apron: "SPIRIT", floor: "parquet", paintStyle: "stripes", centerShape: "star", band: "#1D428A", lines: W },
  },
  {
    key: "inferno",
    label: "Inferno",
    achievement: "sweep-15-ring",
    color: "inferno",
    ring: "inferno",
    colors: ["#FACC15", "#F97316", "#DC2626"],
    court: {
      floor: "ebony",
      paintStyle: "gradient",
      centerShape: "flame",
      band: "#7F1D1D",
      lines: "#FDBA74",
      glow: true,
    },
  },
  {
    key: "lightning",
    label: "Lightning",
    achievement: "streak-10",
    color: "lightning",
    ring: "lightning",
    colors: ["#FDE047", "#60A5FA", "#1E3A8A"],
    court: {
      apron: "BOLT",
      floor: "asphalt",
      paintStyle: "chevron",
      centerShape: "sunburst",
      band: "#0F172A",
      lines: "#FDE047",
      glow: true,
    },
  },
  {
    key: "meadow",
    label: "Meadow",
    achievement: "theme-wins-100",
    color: "meadow",
    ring: "citrus",
    colors: ["#FACC15", "#84CC16", "#22C55E"],
    court: { floor: "maple", paintStyle: "dots", centerShape: "circle", band: "#14532D", lines: W },
  },
  {
    key: "dusk",
    label: "Dusk",
    achievement: "giant-killer-25",
    color: "dusk",
    ring: "dusk",
    colors: ["#F59E0B", "#DB2777", "#7C3AED"],
    court: { floor: "walnut", paintStyle: "gradient", centerShape: "mountain", band: "#2E1065", lines: "#FDE68A" },
  },
  {
    key: "lagoon",
    label: "Lagoon",
    achievement: "won-250",
    color: "lagoon",
    ring: "lagoon",
    colors: ["#5EEAD4", "#06B6D4", "#1D4ED8"],
    court: { floor: "blonde", paintStyle: "honeycomb", centerShape: "double", band: "#134E4A", lines: W },
  },
  {
    key: "voltage",
    label: "Voltage",
    achievement: "group-win-10-total",
    color: "voltage",
    ring: "voltage",
    colors: ["#A3E635", "#22D3EE", "#F0ABFC"],
    court: { floor: "neon", paintStyle: "gradient", centerShape: "hex", band: "#0B0B1A", lines: "#A3E635", glow: true },
  },
  {
    key: "aurora",
    label: "Aurora",
    achievement: "ch-weeks-15",
    color: "AURORA",
    ring: "aurora",
    colors: ["#34D399", "#60A5FA", "#A78BFA"],
    court: {
      floor: "ebony",
      paintStyle: "gradient",
      centerShape: "circle",
      band: "#022C22",
      lines: "#A7F3D0",
      glow: true,
    },
  },
  {
    key: "neon",
    label: "Neon",
    achievement: "played-400",
    color: "neon",
    ring: "neon",
    colors: ["#F472B6", "#22D3EE", "#818CF8"],
    court: {
      floor: "neon",
      paintStyle: "pinstripes",
      centerShape: "star",
      band: "#0B0B1A",
      lines: "#F472B6",
      glow: true,
    },
  },
  {
    key: "nebula",
    label: "Nebula",
    achievement: "won-400-ring",
    color: "nebula",
    ring: "nebula",
    colors: ["#F472B6", "#22D3EE", "#4C1D95"],
    court: { floor: "ebony", paintStyle: "rays", centerShape: "star", band: "#1E1B4B", lines: "#F0ABFC", glow: true },
  },
  {
    key: "prism",
    label: "Prism",
    achievement: "grand-tour",
    color: "PRISM",
    ring: "prism",
    colors: ["#FBBF24", "#34D399", "#60A5FA", "#C084FC", "#F87171"],
    court: { floor: "cream", paintStyle: "stripes", centerShape: "diamond", band: "#4C1D95", lines: "#7C3AED" },
  },
  {
    key: "dynasty",
    label: "Dynasty",
    achievement: "won-500",
    color: "dynasty",
    ring: "dynasty",
    colors: ["#FDE68A", "#FACC15", "#7C3AED"],
    court: {
      floor: "walnut",
      paintStyle: "bars",
      centerShape: "crown",
      band: "#4C1D95",
      lines: "#FDE68A",
      shimmer: true,
    },
  },
  {
    key: "sunset",
    label: "Sunset",
    achievement: "played-750",
    color: "SUNSET",
    ring: "sunset",
    colors: ["#F97316", "#EC4899", "#8B5CF6"],
    court: { floor: "blonde", paintStyle: "gradient", centerShape: "sunburst", band: "#7C2D12", lines: W },
  },
  {
    key: "glacier",
    label: "Glacier",
    achievement: "streak-30",
    color: "glacier",
    ring: "glacier",
    colors: ["#E0F2FE", "#38BDF8", "#0EA5E9"],
    court: {
      floor: "marble",
      paintStyle: "gradient",
      centerShape: "hex",
      band: "#0C4A6E",
      lines: "#0EA5E9",
      shimmer: true,
    },
  },
  {
    key: "eclipse",
    label: "Eclipse",
    achievement: "h2h-win-100",
    color: "eclipse",
    ring: "eclipse",
    colors: ["#FDE68A", "#F97316", "#0F172A"],
    court: {
      floor: "ebony",
      paintStyle: "outline",
      centerShape: "circle",
      band: "#0F172A",
      lines: "#F97316",
      glow: true,
    },
  },
  {
    key: "gold",
    label: "Championship Gold",
    achievement: "won-1000",
    color: "GOLD",
    ring: "championship",
    colors: ["#FFF1B8", "#F5D06F", "#E0A526"],
    court: {
      apron: "GOLD",
      floor: "blonde",
      paintStyle: "bars",
      centerShape: "shield",
      band: "#1C1917",
      lines: "#F5D06F",
      shimmer: true,
    },
  },
];

/** The set banners' and courts' ids ("set-inferno"). */
export const setItem = (set: PremiumSet): string => `set-${set.key}`;

// The sets' banners and courts, in the tables with the rest. A banner drifts through its colors (a loop: it ends
// on the color it starts with); a court is its floor with the lane, the center mark and the lines in them.
for (const set of PREMIUM_SETS) {
  const [a, b, c] = set.colors;
  HEADERS[setItem(set)] = {
    label: set.label,
    css: `linear-gradient(90deg,${set.court.band},${[...set.colors, set.court.band].join(",")})`,
    flow: true,
  };
  const { floor, paintStyle, centerShape, band, lines, glow, shimmer } = set.court;
  COURTS[setItem(set)] = {
    label: set.label,
    floor,
    paint: paintStyle === "outline" ? band : b,
    trim: paintStyle === "gradient" ? (c ?? a) : a,
    paintStyle,
    lines,
    center: c ?? b,
    centerShape,
    apron: { color: band, text: set.court.apron ?? set.label.toUpperCase() },
    ...(glow ? { glow } : {}),
    ...(shimmer ? { shimmer } : {}),
  };
}

/** The story courts (each its own achievement, src/components/ui/courtStories) and the scene banners (each its
 *  own, src/components/ui/bannerScenes): the Premium items that aren't a set's. Easiest to earn first. */
export const STORY_COURTS = [
  ...["ring-season", "usa", "theme-park", "rucker", "heat-check", "all-star"],
  ...["gold", "midnight", "hall-of-fame", "finals", "blacktop", "marble"],
] as const;
export const SCENE_BANNERS = [
  ...["band-lava", "band-dusk", "band-lagoon", "band-meadow"],
  ...["sunset", "arena", "spotlight", "aurora"],
] as const;

/**
 * The locker's Premium items, by slot, easiest to earn first: the sets' name colors and rings; the story courts
 * then the sets' courts; the scene banners then the sets' banners. Each is unlocked by a hard achievement first
 * and is on the Premium price ladder (COINS.PREMIUM_PRICES).
 */
export const PREMIUM_ITEMS: Record<Exclude<Slot, "jersey">, readonly string[]> = {
  color: PREMIUM_SETS.map((s) => s.color),
  ring: PREMIUM_SETS.map((s) => s.ring),
  court: [...STORY_COURTS, ...PREMIUM_SETS.map(setItem)],
  header: [...SCENE_BANNERS, ...PREMIUM_SETS.map(setItem)],
};

/** A set's four pieces, as [slot, key]: its name color, ring, banner and court. */
export const setPieces = (set: PremiumSet): [Slot, string][] => [
  ["color", set.color],
  ["ring", set.ring],
  ["header", setItem(set)],
  ["court", setItem(set)],
];

const SET_OF_PIECE = new Map(
  PREMIUM_SETS.flatMap((set) => setPieces(set).map(([slot, key]) => [`${slot}:${key}`, set])),
);

/** The Premium set this item is a piece of (null for a story court, a scene banner or anything else). */
export const premiumSetOf = (slot: Slot, key: string): PremiumSet | null => SET_OF_PIECE.get(`${slot}:${key}`) ?? null;

/** How the Premium tab groups a slot's items: courts and banners show their stories or scenes, then the sets. */
export const PREMIUM_SECTIONS: Record<Exclude<Slot, "jersey">, [title: string | null, ids: readonly string[]][]> = {
  color: [[null, PREMIUM_ITEMS.color]],
  ring: [[null, PREMIUM_ITEMS.ring]],
  court: [
    ["Stories", STORY_COURTS],
    ["Sets", PREMIUM_SETS.map(setItem)],
  ],
  header: [
    ["Scenes", SCENE_BANNERS],
    ["Sets", PREMIUM_SETS.map(setItem)],
  ],
};
const PREMIUM_LOOKUP = new Map(Object.entries(PREMIUM_ITEMS).map(([slot, keys]) => [slot, new Set(keys)]));

/** Whether an item is on the Premium shelf (PREMIUM_ITEMS). */
export function isPremiumItem(slot: Slot, key: string): boolean {
  return PREMIUM_LOOKUP.get(slot)?.has(key) ?? false;
}
