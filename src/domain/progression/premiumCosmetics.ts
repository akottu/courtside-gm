import { COSMETIC_TEAMS, cosmeticTeamLook, isCosmeticTeam, RETRO_TEAMS } from "./franchises";
import { type BannerKind, type Slot } from "./cosmeticTiers";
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
 * The Colors courts, a pair per color family (the same families as the name colors and rings, in the same order,
 * then black):
 * [family, solid id, its label and color, gradient id, its label and two shades].
 */
export type CourtFamily = ColorFamily | "black";
export const COLOR_COURT_PAIRS: [CourtFamily, string, string, string, string, string, string, string][] = [
  ["red", "red", "Red", "#B91C1C", "ember", "Ember", "#EF4444", "#7F1D1D"],
  ["orange", "orange", "Orange", "#C2410C", "sunset", "Sunset", "#FB923C", "#7C2D12"],
  ["yellow", "yellow", "Yellow", "#CA8A04", "sunburst", "Sunburst", "#FACC15", "#854D0E"],
  ["green", "green", "Green", "#15803D", "forest", "Forest", "#22C55E", "#14532D"],
  ["turquoise", "turquoise", "Turquoise", "#0D9488", "lagoon", "Lagoon", "#2DD4BF", "#134E4A"],
  ["blue", "blue", "Blue", "#1D4ED8", "ocean", "Ocean", "#38BDF8", "#1E3A8A"],
  ["purple", "purple", "Purple", "#6D28D9", "twilight", "Twilight", "#A78BFA", "#2E1065"],
  ["pink", "pink", "Pink", "#DB2777", "berry", "Berry", "#F472B6", "#831843"],
  ["silver", "silver", "Silver", "#71717A", "steel", "Steel", "#D4D4D8", "#3F3F46"],
  // Courts only: black.
  ["black", "black", "Black", "#18181B", "onyx", "Onyx", "#52525B", "#09090B"],
];
const COLOR_COURTS: [string, string, string, string?][] = COLOR_COURT_PAIRS.flatMap(
  ([, solid, solidLabel, color, gradient, gradientLabel, from, to]) => [
    [solid, solidLabel, color] as [string, string, string],
    [gradient, gradientLabel, from, to] as [string, string, string, string],
  ],
);

/** Each Colors court's family ("court-ember" -> "red"), in the order the tab shows them. */
export const COURT_FAMILY: Record<string, CourtFamily> = Object.fromEntries(
  COLOR_COURT_PAIRS.flatMap(([family, solid, , , gradient]) => [
    [`court-${solid}`, family],
    [`court-${gradient}`, family],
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
  // The Colors courts: a maple gym with the lane, center and band in one color (solid) or two shades of one
  // (gradient).
  ...Object.fromEntries(
    COLOR_COURTS.map(([id, label, paint, trim]) => [
      `court-${id}`,
      {
        label,
        floor: "maple",
        paint,
        trim: trim ?? paint,
        paintStyle: trim ? "gradient" : "solid",
        lines: W,
        center: paint,
        centerShape: "circle",
        apron: { color: trim ?? paint, text: "" },
      } satisfies Court,
    ]),
  ),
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

/** The Colors banners' families: the rings' color families, then the dark pair (a brown solid, a black fade). */
export type BannerFamily = ColorFamily | "dark";

/**
 * The Colors banners, built on the rings' colors (FAMILY_SHADES): each family's solid (its main shade), its fade
 * (into its dark shade) and its blend into the next family round the wheel (red into orange ... pink into red;
 * silver into black); then a brown solid and a black fade. Gradients start on the left, under the name, from the
 * darker end where there is one. [id, family, label, css].
 */
const WHEEL: readonly ColorFamily[] = ["red", "orange", "yellow", "green", "turquoise", "blue", "purple", "pink"];
const cap = (w: string) => w[0].toUpperCase() + w.slice(1);
export const COLOR_HEADERS: [string, BannerFamily, string, string][] = [
  ...COLOR_FAMILIES.flatMap((family): [string, BannerFamily, string, string][] => {
    const [, main, dark] = FAMILY_SHADES[family];
    const next = family === "silver" ? undefined : WHEEL[(WHEEL.indexOf(family) + 1) % WHEEL.length];
    const into = next ? FAMILY_SHADES[next][1] : "#18181B";
    return [
      [`band-${family}`, family, cap(family), main],
      [`band-${family}-fade`, family, `${cap(family)} Fade`, `linear-gradient(120deg,${dark},${main})`],
      [
        `band-${family}-${next ?? "black"}`,
        family,
        `${cap(family)} → ${cap(next ?? "black")}`,
        `linear-gradient(120deg,${main},${into})`,
      ],
    ];
  }),
  ["band-brown", "dark", "Brown", "#78350F"],
  ["band-black-fade", "dark", "Black Fade", "linear-gradient(120deg,#09090B,#3F3F46)"],
];

/** Each Colors banner's family ("band-red-fade" -> "red"), in the order the tab shows them. */
export const HEADER_FAMILY: Record<string, BannerFamily> = Object.fromEntries(
  COLOR_HEADERS.map(([id, family]) => [id, family]),
);

/** The Colors banners, then the flowing Drift ones (Premium). */
const HEADER_COLORS: Record<string, Header> = {
  ...Object.fromEntries(COLOR_HEADERS.map(([id, , label, css]) => [id, { label, css, plain: true }])),
  // Flowing gradients: the colors drift across from tier I (each starts and ends on one color, so it loops).
  "band-lagoon": {
    label: "Lagoon Drift",
    css: "linear-gradient(90deg,#042F2E,#0E7490,#0F766E,#1D4ED8,#042F2E)",
    flow: true,
  },
  "band-lava": {
    label: "Lava Drift",
    css: "linear-gradient(90deg,#450A0A,#B91C1C,#EA580C,#9A3412,#450A0A)",
    flow: true,
  },
  "band-dusk": {
    label: "Dusk Drift",
    css: "linear-gradient(90deg,#1E1B4B,#6D28D9,#BE185D,#4C1D95,#1E1B4B)",
    flow: true,
  },
  "band-meadow": {
    label: "Meadow Drift",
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
    label: "Aurora",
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
 * Which tier ladder a banner climbs (BANNER_LADDERS): a team's, a solid color's, or a gradient's (the rest: the
 * gradients, the practice kits' tinted bands, and for now the Premium ones).
 */
export function bannerKind(id: string): BannerKind {
  if (isCosmeticTeam(id)) return "team";
  return /^#[0-9A-Fa-f]{6}$/.test(HEADERS[id]?.css ?? "") ? "solid" : "gradient";
}

// ---------------------------------------------------------------------------
// Buying
// ---------------------------------------------------------------------------

/**
 * The locker's Premium items, by slot, easiest to earn first (and so plainest first): anything with several
 * different colors (the rainbow, galaxy and fire styles, the drifting banners) and every special court. Each
 * is unlocked by a hard achievement first (src/domain/progression/achievements PREMIUM_UNLOCKS, same order)
 * and is on the Premium price ladder (COINS.PREMIUM_PRICES).
 */
export const PREMIUM_ITEMS: Record<Exclude<Slot, "jersey">, readonly string[]> = {
  color: ["SUNSET", "AURORA", "GOLD", "voltage", "glacier", "eclipse", "PRISM", "dynasty"],
  ring: [
    ...["magma", "royal", "spirit", "lightning", "sunset", "ember", "inferno", "citrus"],
    ...["crown", "flame", "solar", "nova", "celestial", "legacy", "apex", "dusk"],
    ...["nebula", "neon", "supernova", "aurora", "opal", "hologram", "diamond", "phantom"],
    ...["galaxy", "prism", "voltage", "rainbow", "glacier", "eternal", "eclipse", "dynasty"],
  ],
  court: [
    ...["ring-season", "usa", "theme-park", "rucker", "heat-check", "all-star"],
    ...["gold", "midnight", "hall-of-fame", "finals", "blacktop", "marble"],
  ],
  header: ["band-lava", "band-dusk", "band-lagoon", "band-meadow", "sunset", "arena", "spotlight", "aurora"],
};
const PREMIUM_LOOKUP = new Map(Object.entries(PREMIUM_ITEMS).map(([slot, keys]) => [slot, new Set(keys)]));

/** Whether an item is on the Premium shelf (PREMIUM_ITEMS). */
export function isPremiumItem(slot: Slot, key: string): boolean {
  return PREMIUM_LOOKUP.get(slot)?.has(key) ?? false;
}
