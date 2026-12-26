import type { CSSProperties } from "react";
import { COSMETIC_TEAMS } from "./franchises";
import { kitKey, KITS } from "./practiceKits";
import type { Tier, UpperTier } from "./cosmeticTiers";

/**
 * Name colors: what a GM's name is drawn in, and how each tier draws it.
 *
 * Four kinds:
 * - kit: the practice kits' muted defaults, free, with no tiers;
 * - solid: one color (and a dark shade of it for the outline);
 * - team: a franchise's colors, the two that read best on the dark page for the letters, a third and fourth
 *   for the sleeve stripes (the darker ones sit inside the letters, where they show);
 * - premium: a gradient of three or more clearly different colors (only Premium names are gradients).
 *
 * The tiers build up, one look at a time (never stacked effects), and only tier V moves:
 * - solid: plain, outline, two-tone, shine, a shine moving slowly down;
 * - team: one team color, a diagonal split, sleeve stripes, the stripes in two colors, the stripes moving down;
 * - premium: each letter its own color, color blocks, diagonal blocks, a diagonal gradient, the gradient sliding
 *   along. Letter by letter can't be one style, so a name shows it through nameLetters (components/ui/NameText).
 */

export type NameKind = "kit" | "solid" | "team" | "premium";

export interface NameColor {
  label: string;
  kind: NameKind;
  /**
   * kit: [text]; solid: [color, dark shade]; team: [letters, split, first stripe, second stripe];
   * premium: the gradient's colors, three or more.
   */
  colors: readonly string[];
}

/** The solids, in the order the locker shows them (two rows of six). */
export const SOLID_NAMES: [id: string, label: string, color: string, dark: string][] = [
  ["HOTRED", "Hot Hand", "#EF4444", "#7F1D1D"],
  ["TANGERINE", "Fast Break", "#FB923C", "#7C2D12"],
  ["LEMON", "Lemon Drop", "#FDE047", "#713F12"],
  ["LIME", "Key Lime", "#A3E635", "#365314"],
  ["TOXIC", "Toxic Green", "#4ADE80", "#14532D"],
  ["SPLASH", "Splash Zone", "#40E0D0", "#134E4A"],
  ["SKY", "Sky Hook", "#38BDF8", "#0C4A6E"],
  ["DEEPBLUE", "Deep Blue", "#4F7FF7", "#1E3A8A"],
  ["VIOLET", "Purple Reign", "#A78BFA", "#4C1D95"],
  ["DEVOTION", "Bubble Gum", "#F472B6", "#831843"],
  ["SILVER", "Silver Screen", "#D4D4D8", "#52525B"],
  ["SNOW", "Snow White", "#FAFAFA", "#3F3F46"],
];

/** Each team's name colors: [letters, split, first stripe, second stripe], by its id (franchises COSMETIC_TEAMS). */
export const TEAM_NAME_COLORS: Record<string, readonly [string, string, string, string]> = {
  PHI: ["#1D8FE0", "#ED174C", "#FFFFFF", "#0A2A66"],
  CHB: ["#F9423A", "#1FB8D6", "#FFFFFF", "#0C2340"],
  BUF: ["#3B82F6", "#F58426", "#FFFFFF", "#0B2A5B"],
  MIL: ["#1F9D55", "#EEE1C6", "#0077C0", "#00471B"],
  WSB: ["#E0284E", "#FFFFFF", "#1D4ED8", "#0A1F44"],
  CHI: ["#E0284E", "#FFFFFF", "#000000", "#7A0A24"],
  CLE: ["#C21A54", "#FDBB30", "#041E42", "#FFFFFF"],
  BOS: ["#22A35A", "#FFFFFF", "#BA9653", "#0B3D20"],
  LAC: ["#E0284E", "#3B82F6", "#FFFFFF", "#0A0A0A"],
  KEN: ["#22A35A", "#FDBB30", "#FFFFFF", "#0B3D20"],
  MEM: ["#7D96C9", "#F5B112", "#12173F", "#FFFFFF"],
  VAN: ["#00B2A9", "#E43C40", "#BC7844", "#FFFFFF"],
  ATL: ["#E03A3E", "#C1D32F", "#FFFFFF", "#26282A"],
  MIA: ["#E11D48", "#F9A01B", "#000000", "#FFFFFF"],
  CHA: ["#00A3B8", "#7C5CDB", "#FFFFFF", "#1D1160"],
  UTA: ["#7C4DCC", "#00A9B7", "#C77E3A", "#FFFFFF"],
  SAC: ["#8B5CF6", "#A2AAAD", "#000000", "#FFFFFF"],
  NYK: ["#F58426", "#1E88E5", "#FFFFFF", "#0B2A5B"],
  LAL: ["#FDB927", "#8B5CF6", "#FFFFFF", "#111111"],
  ORL: ["#2B9BE0", "#C4CED4", "#000000", "#FFFFFF"],
  DAL: ["#2B7FC2", "#B8C4CA", "#002B5E", "#FFFFFF"],
  SYR: ["#E0284E", "#FDBB30", "#FFFFFF", "#0C2340"],
  BKN: ["#FFFFFF", "#A1A1AA", "#000000", "#52525B"],
  DEN: ["#FEC524", "#3B6FD4", "#8B2131", "#FFFFFF"],
  IND: ["#FDBB30", "#2F5DA8", "#BEC0C2", "#002D62"],
  NOP: ["#B4975A", "#3B5BA9", "#C8102E", "#FFFFFF"],
  DET: ["#3B66E0", "#E0284E", "#FFFFFF", "#002D62"],
  TOR: ["#E0284E", "#B4975A", "#000000", "#FFFFFF"],
  HOU: ["#E0284E", "#C4CED4", "#000000", "#FFFFFF"],
  CIN: ["#2F6BD6", "#FFFFFF", "#C8102E", "#002B5C"],
  STL: ["#F37021", "#3B5BA9", "#C4CED4", "#FFFFFF"],
  SAS: ["#C4CED4", "#FFFFFF", "#000000", "#52525B"],
  VIR: ["#E03A3E", "#FFFFFF", "#003DA5", "#0A0A0A"],
  PHX: ["#E56020", "#8B5CF6", "#F9AD1B", "#000000"],
  SEA: ["#FFC200", "#1F9D55", "#FFFFFF", "#00653A"],
  OKC: ["#1E90E0", "#EF3B24", "#FDBB30", "#002D62"],
  MIN: ["#78BE20", "#3D7DC8", "#0C2340", "#FFFFFF"],
  POR: ["#E03A3E", "#FFFFFF", "#000000", "#A1A1AA"],
  GSW: ["#FFC72C", "#3B6FD4", "#FFFFFF", "#1D428A"],
  WAS: ["#E31837", "#2F5DA8", "#FFFFFF", "#C4CED4"],
};

/** The Premium names, in the order the locker shows them (four rows of four). */
export const PREMIUM_NAMES: [id: string, label: string, colors: string[]][] = [
  ["inferno", "Inferno", ["#DC2626", "#F97316", "#FACC15"]],
  ["glacier", "Glacier", ["#E0F2FE", "#38BDF8", "#1E40AF"]],
  ["AURORA", "Aurora", ["#22C55E", "#06B6D4", "#8B5CF6"]],
  ["SUNSET", "Sunset", ["#FB923C", "#EC4899", "#7C3AED"]],
  ["dynasty", "Dynasty", ["#FACC15", "#7C3AED", "#FFFFFF"]],
  ["watermelon", "Watermelon", ["#FB7185", "#FECDD3", "#22C55E"]],
  ["cottoncandy", "Cotton Candy", ["#F9A8D4", "#93C5FD", "#C4B5FD"]],
  ["citrus", "Citrus", ["#FDE047", "#FB923C", "#84CC16"]],
  ["deepsea", "Deep Sea", ["#2DD4BF", "#0F766E", "#2563EB"]],
  ["canyon", "Canyon", ["#FDE68A", "#FB923C", "#B45309"]],
  ["neon", "Neon", ["#F0ABFC", "#22D3EE", "#A3E635"]],
  ["emerald", "Emerald", ["#059669", "#FACC15", "#D9F99D"]],
  ["PRISM", "Prism", ["#F87171", "#FBBF24", "#34D399", "#60A5FA", "#C084FC"]],
  ["thunder", "Thunderstorm", ["#FDE047", "#FFFFFF", "#64748B"]],
  ["champagne", "Champagne", ["#FEF3C7", "#FDA4AF", "#D4A373"]],
  ["fireice", "Fire and Ice", ["#EF4444", "#F8FAFC", "#3B82F6"]],
];

/** A name color by id: only the table's own entries ("toString" isn't one). */
const nameColorOf = (id: string | undefined): NameColor | undefined =>
  id && Object.prototype.hasOwnProperty.call(NAME_COLORS, id) ? NAME_COLORS[id] : undefined;

export const PREMIUM_NAME_IDS: readonly string[] = PREMIUM_NAMES.map(([id]) => id);

export const NAME_COLORS: Record<string, NameColor> = {
  ...Object.fromEntries(KITS.map((k) => [kitKey(k.id), { label: k.label, kind: "kit", colors: [k.text] }])),
  ...Object.fromEntries(
    SOLID_NAMES.map(([id, label, color, dark]) => [id, { label, kind: "solid", colors: [color, dark] }]),
  ),
  ...Object.fromEntries(
    COSMETIC_TEAMS.map((t) => [t.id, { label: t.team, kind: "team", colors: TEAM_NAME_COLORS[t.id] }]),
  ),
  ...Object.fromEntries(PREMIUM_NAMES.map(([id, label, colors]) => [id, { label, kind: "premium", colors }])),
};

/** What each tier of a name looks like, by kind, in a few words (the locker's tier chips). */
export const NAME_TIER_BLURBS: Record<Exclude<NameKind, "kit">, Record<UpperTier, string>> = {
  solid: { 2: "outline", 3: "two-tone", 4: "shine", 5: "a shine moving down" },
  team: { 2: "diagonal split", 3: "sleeve stripes", 4: "two-color stripes", 5: "the stripes moving" },
  premium: { 2: "color blocks", 3: "diagonal blocks", 4: "diagonal gradient", 5: "the colors sliding along" },
};

// Every layer of a name is clipped to its letters.
const CLIP = { WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" } as const;
/** Two-tone: the top half lighter, the bottom half darker, split hard. */
const TWO_TONE = "linear-gradient(180deg,rgba(255,255,255,.35) 0 52%,rgba(0,0,0,.3) 52% 100%)";
/** Shine: light across the top of the letters, fading out. */
const SHINE = "linear-gradient(180deg,rgba(255,255,255,.55) 0 28%,rgba(255,255,255,0) 58%)";
/** Tier V of a solid: a band of light three names tall, moving down through the letters (cosmetic-name-drop). */
const BAND = "linear-gradient(180deg,transparent 0 38%,rgba(255,255,255,.85) 50%,transparent 62% 100%)";
/** The two-color split of a team name, at the same angle as a Premium name's diagonal. */
const DIAGONAL = 115;

const flat = (c: string) => `linear-gradient(${c},${c})`;
/** An outline a sixteenth of the letters' height all round (1px at 15px). */
const outline = (c: string) =>
  [`0.06em 0`, `-0.06em 0`, `0 0.06em`, `0 -0.06em`].map((at) => `drop-shadow(${at} 0 ${c})`).join(" ");
/** A team's sleeve stripes: two bands just above the bottom of the letters. */
const stripes = (a: string, b: string) =>
  `linear-gradient(180deg,transparent 0 52%,${a} 52% 58%,transparent 58% 63%,${b} 63% 69%,transparent 69% 100%)`;
/** The same stripes on a tile one line tall, repeated down the letters so they can move (cosmetic-name-stripes). */
const stripeTile = (a: string, b: string) =>
  `linear-gradient(180deg,transparent 0 30%,${a} 30% 37%,transparent 37% 44%,${b} 44% 51%,transparent 51% 100%)`;
/** A Premium name's colors as equal blocks with hard edges, at an angle (90: side by side). */
const blocks = (colors: readonly string[], angle: number) => {
  const w = 100 / colors.length;
  const stops = colors.map((c, i) => `${c} ${+(i * w).toFixed(2)}% ${+((i + 1) * w).toFixed(2)}%`);
  return `linear-gradient(${angle}deg,${stops.join(",")})`;
};
const gradient = (colors: readonly string[], angle: number) => `linear-gradient(${angle}deg,${colors.join(",")})`;

/**
 * Inline style for a name in its color at its tier (empty with no color, or one that isn't sold any more). Tier V
 * is the only one that moves; with reduced motion it holds still (globals.css).
 */
export function nameStyle(colorId: string | undefined, tier: Tier = 1): CSSProperties {
  const name = nameColorOf(colorId);
  if (!name) return {};
  const c = name.colors;
  switch (name.kind) {
    case "kit":
      return { color: c[0] };
    case "solid":
      if (tier === 1) return { color: c[0] };
      if (tier === 2) return { color: c[0], filter: outline(c[1]) };
      if (tier === 3) return { backgroundImage: `${TWO_TONE},${flat(c[0])}`, ...CLIP };
      if (tier === 4) return { backgroundImage: `${SHINE},${flat(c[0])}`, ...CLIP };
      return {
        backgroundImage: `${BAND},${flat(c[0])}`,
        backgroundSize: "100% 300%,100% 100%",
        backgroundRepeat: "no-repeat",
        animation: "cosmetic-name-drop 7s ease-in-out infinite",
        ...CLIP,
      };
    case "team": {
      if (tier === 1) return { color: c[0] };
      const split = `linear-gradient(${DIAGONAL}deg,${c[0]} 0 52%,${c[1]} 52% 100%)`;
      if (tier === 2) return { backgroundImage: split, ...CLIP };
      if (tier === 3) return { backgroundImage: `${stripes(c[2], c[2])},${split}`, ...CLIP };
      if (tier === 4) return { backgroundImage: `${stripes(c[2], c[3])},${split}`, ...CLIP };
      return {
        backgroundImage: `${stripeTile(c[2], c[3])},${split}`,
        backgroundSize: "100% 1.4em,100% 100%",
        backgroundRepeat: "repeat-y,no-repeat",
        animation: "cosmetic-name-stripes 6s linear infinite",
        ...CLIP,
      };
    }
    case "premium":
      // Tier I colors each letter (nameLetters); one style can only give the name its first color.
      if (tier === 1) return { color: c[0] };
      if (tier === 2) return { backgroundImage: blocks(c, 90), ...CLIP };
      if (tier === 3) return { backgroundImage: blocks(c, DIAGONAL), ...CLIP };
      if (tier === 4) return { backgroundImage: gradient(c, DIAGONAL), ...CLIP };
      // Drawn twice as wide and ending on its first color, so it slides round without a seam.
      return {
        backgroundImage: gradient([...c, c[0]], 90),
        backgroundSize: "200% 100%",
        animation: "cosmetic-name-slide 8s linear infinite",
        ...CLIP,
      };
  }
}

/**
 * The color of each letter, when a name is drawn letter by letter (a Premium name at tier I: its colors in turn,
 * starting over after the last), or null when one style draws it (nameStyle). Spaces don't use up a color.
 */
export function nameLetters(colorId: string | undefined, tier: Tier = 1, text: string): string[] | null {
  const name = nameColorOf(colorId);
  if (!name || name.kind !== "premium" || tier !== 1) return null;
  let n = 0;
  return Array.from(text).map((ch) => (ch.trim() ? name.colors[n++ % name.colors.length] : name.colors[0]));
}
