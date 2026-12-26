import { COSMETIC_TEAMS } from "./franchises";
import { kitKey, KITS } from "./practiceKits";
import { PREMIUM_NAMES, SOLID_NAMES, TEAM_NAME_COLORS } from "./nameColors";
import type { Tier, UpperTier } from "./cosmeticTiers";

/**
 * Avatar rings: the band drawn round a GM's picture, and how each tier draws it. They match the name colors
 * (nameColors.ts): the same twelve solids, the same team colors and the same sixteen Premium gradients, with the
 * same ids for the solids and teams (a Premium ring's id is its name's in lower case).
 *
 * Four kinds:
 * - kit: the practice kits' plain rings, free, with no tiers;
 * - solid: one color (and its dark shade, for the texture's shadows);
 * - team: a franchise's three colors;
 * - premium: a gradient of three or more clearly different colors.
 *
 * The tiers build up, one look at a time (never stacked effects), and only tier V moves:
 * - solid: plain, rope (a braided cord), net (a crosshatch), a triple ring, a shine circling the plain ring;
 * - team: alternating panels of the first two colors, a split, the split piped in the third color, thirds, the
 *   thirds turning;
 * - premium: beads in the colors in turn, a segmented gradient, a smooth gradient, a double gradient ring, the
 *   two rings of the double turning opposite ways.
 *
 * What a ring looks like (ringArt) is plain data, layers of CSS backgrounds; components/ui/Avatar draws it.
 */

export type RingKind = "kit" | "solid" | "team" | "premium";

export interface Ring {
  label: string;
  kind: RingKind;
  /** kit: [color]; solid: [color, dark shade]; team: its three colors; premium: the gradient's colors. */
  colors: readonly string[];
  /** Tier I as one CSS background, for a small preview (a toast's swatch). */
  css: string;
}

/** The Premium rings' ids: their names' in lower case. */
const premiumRingId = (nameId: string): string => nameId.toLowerCase();

/** The solid rings' ids, in the order the locker shows them (two rows of six on a wide screen). */
export const SOLID_RING_IDS: readonly string[] = SOLID_NAMES.map(([id]) => id);
/** The Premium rings' ids, in the order the locker shows them (two rows of eight). */
export const PREMIUM_RING_IDS: readonly string[] = PREMIUM_NAMES.map(([id]) => premiumRingId(id));

const loop = (colors: readonly string[]) => [...colors, colors[0]].join(",");
const conic = (colors: readonly string[], from = 0) => `conic-gradient(from ${from}deg,${loop(colors)})`;

export const RINGS: Record<string, Ring> = {
  ...Object.fromEntries(
    KITS.map((k) => [kitKey(k.id), { label: k.label, kind: "kit", colors: [k.base], css: k.base } satisfies Ring]),
  ),
  ...Object.fromEntries(
    SOLID_NAMES.map(([id, label, color, dark]) => [
      id,
      { label, kind: "solid", colors: [color, dark], css: color } satisfies Ring,
    ]),
  ),
  ...Object.fromEntries(
    COSMETIC_TEAMS.map((t) => {
      const [a, b] = TEAM_NAME_COLORS[t.id];
      return [t.id, { label: t.team, kind: "team", colors: TEAM_NAME_COLORS[t.id], css: panels(a, b) } satisfies Ring];
    }),
  ),
  ...Object.fromEntries(
    PREMIUM_NAMES.map(([id, label, colors]) => [
      premiumRingId(id),
      { label, kind: "premium", colors, css: conic(colors) } satisfies Ring,
    ]),
  ),
};

/** A ring by id: only the table's own entries ("toString" isn't one). */
export const ringOf = (id: string | undefined): Ring | undefined =>
  id && Object.prototype.hasOwnProperty.call(RINGS, id) ? RINGS[id] : undefined;

/** What each tier of a ring looks like, by kind, in a few words (the locker's tier chips). */
export const RING_TIER_BLURBS: Record<Exclude<RingKind, "kit">, Record<UpperTier, string>> = {
  solid: { 2: "rope", 3: "net", 4: "triple ring", 5: "a shine circling it" },
  team: { 2: "split", 3: "piping on the split", 4: "thirds", 5: "the thirds turning" },
  premium: { 2: "segmented gradient", 3: "gradient", 4: "double ring", 5: "the two rings turning" },
};

/**
 * One layer of a ring, drawn over the ones before it. Positions across the band run from 0 (its inner edge, by
 * the picture) to 1 (its outer edge).
 */
export interface RingLayer {
  /** A CSS background, drawn as a circle the size of the ring (only the band round the picture shows). */
  background: string;
  /** Only this part of the band shows ([from, to] across it); all of it when absent. */
  band?: readonly [from: number, to: number];
  /** A mask (CSS image) cutting the layer round the ring, such as the gaps between segments. */
  mask?: string;
  /** Turns round the picture, clockwise or the other way (tier V only). */
  spin?: "cw" | "ccw";
  /** Light laid over the layers below (screen blend). */
  light?: true;
}

export interface RingArt {
  layers: RingLayer[];
  /** Beads round the band, in these colors in turn (a Premium ring at tier I). */
  beads?: readonly string[];
  /** A rope round the band: strands of the color twisted on the slant, shaded with the dark (a solid at tier II). */
  rope?: readonly [color: string, dark: string];
}

/** The two halves of a team's split meet on a diagonal, like a team name's split. */
const SPLIT_FROM = 25;
/** A team ring's tier I: twelve panels, its first two colors in turn. */
function panels(a: string, b: string): string {
  return `repeating-conic-gradient(${a} 0 30deg,${b} 30deg 60deg)`;
}
/** A light that travels round the ring, its tail fading behind it. */
const TRAVELLING_LIGHT = "conic-gradient(transparent 0 62%,rgba(255,255,255,.75) 88%,transparent 100%)";

/** The color part way from one hex to another ("#EF4444" toward white by 0.45). */
export function mix(from: string, to: string, t: number): string {
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [a, b] = [rgb(from), rgb(to)];
  return `#${a
    .map((x, i) =>
      Math.round(x + (b[i] - x) * t)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")
    .toUpperCase()}`;
}

/**
 * How a ring is drawn at a tier, as layers (null for no ring, or one that isn't sold any more). Tier V is the only
 * one that moves; with reduced motion it holds still (globals.css).
 */
export function ringArt(id: string | undefined, tier: Tier = 1): RingArt | null {
  const ring = ringOf(id);
  if (!ring) return null;
  const c = ring.colors;
  switch (ring.kind) {
    case "kit":
      return { layers: [{ background: c[0] }] };
    case "solid": {
      const [color, dark] = c;
      if (tier === 1) return { layers: [{ background: color }] };
      // Rope: the strands lie on its dark shade, which shows between them.
      if (tier === 2) return { layers: [{ background: dark }], rope: [color, dark] };
      if (tier === 3) {
        // Net: a crosshatch of its dark shade over the color.
        const lines = (angle: number) => `repeating-linear-gradient(${angle}deg,${dark} 0 1.8%,transparent 1.8% 6.5%)`;
        return { layers: [{ background: color }, { background: `${lines(45)},${lines(-45)}` }] };
      }
      if (tier === 4)
        // Three thin rings of the color, its dark shade between them.
        return {
          layers: [
            { background: dark },
            { background: color, band: [0, 0.26] },
            { background: color, band: [0.37, 0.63] },
            { background: color, band: [0.74, 1] },
          ],
        };
      return { layers: [{ background: color }, { background: TRAVELLING_LIGHT, spin: "cw", light: true }] };
    }
    case "team": {
      const [a, b, third] = c;
      if (tier === 1) return { layers: [{ background: panels(a, b) }] };
      if (tier === 2) return { layers: [{ background: `conic-gradient(from ${SPLIT_FROM}deg,${a} 0 50%,${b} 50%)` }] };
      if (tier === 3)
        return {
          layers: [
            {
              background: `conic-gradient(from ${SPLIT_FROM}deg,${third} 0 2%,${a} 2% 48%,${third} 48% 52%,${b} 52% 98%,${third} 98%)`,
            },
          ],
        };
      const thirds = `conic-gradient(from ${SPLIT_FROM}deg,${a} 0 33.34%,${b} 33.34% 66.67%,${third} 66.67%)`;
      return { layers: [{ background: thirds, ...(tier === 5 ? { spin: "cw" as const } : {}) }] };
    }
    case "premium": {
      if (tier === 1) return { layers: [], beads: c };
      // Twelve segments, a gap of a tenth of a segment after each.
      if (tier === 2)
        return {
          layers: [{ background: conic(c), mask: "repeating-conic-gradient(#000 0 27deg,transparent 27deg 30deg)" }],
        };
      if (tier === 3) return { layers: [{ background: conic(c) }] };
      // Two rings, the inner one's colors half way round from the outer's; at V they turn opposite ways.
      const moving = tier === 5;
      return {
        layers: [
          { background: conic(c, 180), band: [0, 0.44], ...(moving ? { spin: "ccw" as const } : {}) },
          { background: conic(c), band: [0.56, 1], ...(moving ? { spin: "cw" as const } : {}) },
        ],
      };
    }
  }
}

/**
 * How many strands twist round a rope ring whose band starts `inner` of the way out: each crosses the band on the
 * slant, about two to every bead's width.
 */
export function ropeStrands(inner: number): number {
  return Math.round((2.2 * Math.PI * (1 + inner)) / (1 - inner));
}

/**
 * How many beads go round a ring whose band starts `inner` of the way out from the middle: as many as fit side by
 * side round the middle of the band, a whole number of times through the colors (`colors` of them).
 */
export function beadCount(colors: number, inner: number): number {
  const fit = Math.floor((Math.PI * (1 + inner)) / (1 - inner));
  return Math.max(colors, fit - (fit % colors));
}
