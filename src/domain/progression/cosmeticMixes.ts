import { COLOR_FAMILIES, FAMILY_SHADES, type ColorFamily } from "./colorFamilies";
import { COURTS, HEADERS, type Court, type Header, type PaintStyle } from "./premiumCosmetics";
import { isCosmeticTeam } from "./franchises";
import type { BannerKind } from "./cosmeticTiers";

/**
 * Banners and courts a GM builds themselves, like a jersey kit: a style (a fade, a blend of two or three colors,
 * stripes; a court's lane solid, fading, striped or checked) and a color for each of its parts.
 *
 * - **What's bought** is the style, once ("header:mix-blend", "court:mix-stripes"), and its tiers on top
 *   ("header:mix-blend@3"); every banner or court built in that style shares them.
 * - **The colors** are the rings' color families plus black (and white, for the parts a name or the lines never sit
 *   on). Each is unlocked by owning that color's solid in the same slot ("header:band-red", "court:court-red");
 *   white is everyone's.
 * - **What's worn** is the build itself: the style and its colors, "mix-blend.red.purple"
 *   ("mix-stripes.green.white.yellow.blue" for a court: lane, stripes, band, center).
 */

export type MixColor = ColorFamily | "black" | "white";
export const MIX_COLORS: readonly MixColor[] = [...COLOR_FAMILIES, "black", "white"];
/** Each color's light, main and dark shade (black and white besides the families'). */
export const MIX_SHADES: Record<MixColor, [light: string, main: string, dark: string]> = {
  ...FAMILY_SHADES,
  black: ["#71717A", "#18181B", "#3F3F46"],
  white: ["#FFFFFF", "#F4F4F5", "#D4D4D8"],
};

export type MixSlot = "header" | "court";
export const MIX_STYLES = {
  header: ["fade", "blend", "blend3", "stripes"],
  court: ["solid", "fade", "stripes", "checker"],
} as const;
export type MixStyle<S extends MixSlot = MixSlot> = (typeof MIX_STYLES)[S][number];

/** Each style's parts, in order, and whether white can go there (never where a name or the court's lines sit). */
export const MIX_PARTS: Record<MixSlot, Record<string, { label: string; white: boolean }[]>> = {
  header: {
    fade: [{ label: "Color", white: false }],
    blend: [
      { label: "Left", white: false },
      { label: "Right", white: true },
    ],
    blend3: [
      { label: "Left", white: false },
      { label: "Middle", white: true },
      { label: "Right", white: true },
    ],
    stripes: [
      { label: "Body", white: false },
      { label: "Stripe", white: true },
      { label: "Stripe", white: true },
    ],
  },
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
  header: { fade: "Fade", blend: "Blend", blend3: "Three-color", stripes: "Stripes" },
  court: { solid: "Solid lane", fade: "Fading lane", stripes: "Striped lane", checker: "Checked lane" },
};

/** The item that's bought for a style ("mix-blend"). */
export const mixStyleItem = (style: string): string => `mix-${style}`;

/** A build's id: its style and colors ("mix-blend.red.purple"). */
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

/** The item whose purchase a worn id counts on: a build's style ("mix-blend.red.purple" -> "mix-blend"), else itself. */
export function ownedAs(slot: MixSlot, id: string): string {
  const mix = parseMix(slot, id);
  return mix ? mixStyleItem(mix.style) : id;
}

/** The solid that unlocks a color for building ("band-red", "court-red"); null for white, everyone's. */
export function mixColorItem(slot: MixSlot, color: MixColor): string | null {
  if (color === "white") return null;
  return slot === "header" ? `band-${color}` : `court-${color}`;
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
const cap = (w: string) => w[0].toUpperCase() + w.slice(1);
const luminance = (hex: string) =>
  [1, 3, 5].reduce((s, i, k) => s + parseInt(hex.slice(i, i + 2), 16) * [0.299, 0.587, 0.114][k], 0);

/** A built banner's look and name. */
function mixBanner(mix: Mix): Header {
  const [a, b, c] = mix.colors;
  const names = mix.colors.map(cap);
  switch (mix.style) {
    case "fade": {
      // Its darker shade on the left, under the name.
      const [x, y] = [MIX_SHADES[a][2], main(a)].sort((p, q) => luminance(p) - luminance(q));
      return { label: `${cap(a)} Fade`, css: `linear-gradient(120deg,${x},${y})` };
    }
    case "blend":
      return { label: names.join(" → "), css: `linear-gradient(120deg,${main(a)},${main(b)})` };
    case "blend3":
      return { label: names.join(" → "), css: `linear-gradient(120deg,${main(a)},${main(b)},${main(c)})` };
    default:
      // Stripes: the teams' banner layout, two slanted stripes across a body.
      return {
        label: `${names.join(" · ")} Stripes`,
        css: `linear-gradient(115deg,${main(a)} 0%,${main(a)} 58%,${main(b)} 58%,${main(b)} 66%,${main(c)} 66%,${main(c)} 72%,${main(a)} 72%)`,
      };
  }
}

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

/** A banner, from the table or built ("mix-blend.red.purple"); undefined for neither. */
export function bannerOf(id: string | undefined): Header | undefined {
  if (!id) return undefined;
  if (Object.prototype.hasOwnProperty.call(HEADERS, id)) return HEADERS[id];
  const mix = parseMix("header", id);
  return mix ? mixBanner(mix) : undefined;
}

/** A court, from the table or built ("mix-stripes.green.white.yellow.blue"); undefined for neither. */
export function courtOf(id: string | undefined): Court | undefined {
  if (!id) return undefined;
  if (Object.prototype.hasOwnProperty.call(COURTS, id)) return COURTS[id];
  const mix = parseMix("court", id);
  return mix ? mixCourt(mix) : undefined;
}

/**
 * Which tier ladder a banner climbs (BANNER_LADDERS): a team's, a solid color's, or a gradient's (the rest: the
 * gradients, the practice kits' tinted bands, built banners, and for now the Premium ones).
 */
export function bannerKind(id: string): BannerKind {
  if (isCosmeticTeam(id)) return "team";
  return /^#[0-9A-Fa-f]{6}$/.test(bannerOf(id)?.css ?? "") ? "solid" : "gradient";
}
