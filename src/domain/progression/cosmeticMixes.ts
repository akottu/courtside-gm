import { COLOR_FAMILIES, FAMILY_SHADES, type ColorFamily } from "./colorFamilies";
import { COURTS, type Court, type PaintStyle } from "./premiumCosmetics";

/**
 * Courts a GM builds themselves, like a jersey kit: a style (the lane solid, fading, striped or checked) and a color
 * for each of its parts.
 *
 * - **What's bought** is the style, once ("court:mix-stripes"), and its tiers on top ("court:mix-stripes@3"); every
 *   court built in that style shares them.
 * - **The colors** are the color families plus black (and white, for the parts the lines never sit on). Each is
 *   unlocked by owning that color's solid court ("court:court-red"); white is everyone's.
 * - **What's worn** is the build itself: the style and its colors, "mix-stripes.green.white.yellow.blue" (lane,
 *   stripes, band, center).
 */

export type MixColor = ColorFamily | "black" | "white";
export const MIX_COLORS: readonly MixColor[] = [...COLOR_FAMILIES, "black", "white"];
/** Each color's light, main and dark shade (black and white besides the families'). */
export const MIX_SHADES: Record<MixColor, [light: string, main: string, dark: string]> = {
  ...FAMILY_SHADES,
  black: ["#71717A", "#18181B", "#3F3F46"],
  white: ["#FFFFFF", "#F4F4F5", "#D4D4D8"],
};

export type MixSlot = "court";
export const MIX_STYLES = {
  court: ["solid", "fade", "stripes", "checker"],
} as const;
export type MixStyle<S extends MixSlot = MixSlot> = (typeof MIX_STYLES)[S][number];

/** Each style's parts, in order, and whether white can go there (never where a name or the court's lines sit). */
export const MIX_PARTS: Record<MixSlot, Record<string, { label: string; white: boolean }[]>> = {
  court: {
    solid: [
      { label: "Lane", white: false },
      { label: "Band", white: false },
      { label: "Center", white: false },
    ],
    fade: [
      { label: "Lane", white: false },
      { label: "Band", white: false },
      { label: "Center", white: false },
    ],
    stripes: [
      { label: "Lane", white: false },
      { label: "Stripes", white: true },
      { label: "Band", white: false },
      { label: "Center", white: false },
    ],
    checker: [
      { label: "Lane", white: false },
      { label: "Checks", white: true },
      { label: "Band", white: false },
      { label: "Center", white: false },
    ],
  },
};

/** Each style's name in the locker. */
export const MIX_STYLE_LABELS: Record<MixSlot, Record<string, string>> = {
  court: { solid: "Solid lane", fade: "Fading lane", stripes: "Striped lane", checker: "Checked lane" },
};

/** The item that's bought for a style ("mix-stripes"). */
export const mixStyleItem = (style: string): string => `mix-${style}`;

/** A build's id: its style and colors ("mix-stripes.green.white.yellow.blue"). */
export const mixId = (style: string, colors: readonly MixColor[]): string => `mix-${style}.${colors.join(".")}`;

export interface Mix {
  slot: MixSlot;
  style: string;
  colors: MixColor[];
}

/** A build from its id, or null if it isn't a valid one for the slot (a style, then a color for each part). */
export function parseMix(slot: MixSlot, id: string): Mix | null {
  const m = /^mix-([a-z0-9]+)\.([a-z.]+)$/.exec(id);
  if (!m) return null;
  const parts = MIX_PARTS[slot][m[1]];
  if (!parts) return null;
  const colors = m[2].split(".") as MixColor[];
  if (colors.length !== parts.length) return null;
  const ok = colors.every((c, i) => MIX_COLORS.includes(c) && (c !== "white" || parts[i].white));
  return ok ? { slot, style: m[1], colors } : null;
}

/** The item whose purchase a worn id counts on: a build's style ("mix-fade.red.red.red" -> "mix-fade"), else itself. */
export function ownedAs(slot: MixSlot, id: string): string {
  const mix = parseMix(slot, id);
  return mix ? mixStyleItem(mix.style) : id;
}

/** The solid that unlocks a color for building ("court-red"); null for white, everyone's. */
export function mixColorItem(slot: MixSlot, color: MixColor): string | null {
  return color === "white" ? null : `${slot}-${color}`;
}

/** Whether a GM can wear a build: they own its style and every color in it. */
export function ownsMix(slot: MixSlot, id: string, owned: readonly string[]): boolean {
  const mix = parseMix(slot, id);
  if (!mix || !owned.includes(`${slot}:${mixStyleItem(mix.style)}`)) return false;
  return mix.colors.every((c) => {
    const item = mixColorItem(slot, c);
    return !item || owned.includes(`${slot}:${item}`);
  });
}

const main = (c: MixColor) => MIX_SHADES[c][1];
const COURT_PAINT: Record<string, PaintStyle> = {
  solid: "solid",
  fade: "gradient",
  stripes: "stripes",
  checker: "checker",
};

/** A built court: a maple gym with the lane in its style and colors, the band and the center circle in theirs. */
function mixCourt(mix: Mix): Court {
  const [lane, ...rest] = mix.colors;
  const pattern = mix.colors.length === 4 ? rest[0] : undefined;
  const [band, center] = pattern ? rest.slice(1) : rest;
  return {
    label: `Custom ${MIX_STYLE_LABELS.court[mix.style].toLowerCase()}`,
    floor: "maple",
    paint: main(lane),
    trim: pattern ? main(pattern) : mix.style === "fade" ? MIX_SHADES[lane][2] : main(lane),
    paintStyle: COURT_PAINT[mix.style],
    lines: "#FFFFFF",
    center: main(center),
    centerShape: "circle",
    apron: { color: main(band), text: "" },
  };
}

/** A court, from the table or built ("mix-stripes.green.white.yellow.blue"); undefined for neither. */
export function courtOf(id: string | undefined): Court | undefined {
  if (!id) return undefined;
  if (Object.prototype.hasOwnProperty.call(COURTS, id)) return COURTS[id];
  const mix = parseMix("court", id);
  return mix ? mixCourt(mix) : undefined;
}
