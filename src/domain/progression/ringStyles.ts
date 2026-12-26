import { COSMETIC_TEAMS } from "./franchises";
import { kitKey, KITS } from "./practiceKits";
import { outlineTint, PREMIUM_NAMES, SOLID_NAMES, TEAM_NAME_COLORS } from "./nameColors";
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
 * The tiers build up, one look at a time (never stacked effects), and only tier V moves. They go tier for tier
 * with a name's (nameColors.ts): the same idea on a ring as on letters where one fits both.
 * - solid: plain, outlined, net (a crosshatch), four quadrants with a shine, the quadrants turning one way as the
 *   shine circles the other;
 * - team: alternating panels of the first two colors (a name's alternating letters), a split, the split with a thin
 *   border of the third color where the halves meet (a name's jersey stripes), thirds, the thirds turning;
 * - premium: beads in the colors in turn (a name's letters), segments each one solid color, the gradient cut into
 *   segments, a gradient, the colors turning round (a name's colors sliding along).
 *
 * Every look is drawn to show at the smallest sizes too: the band is never under 3px (ringBand), and a net's lines
 * and the gaps between segments are at least a pixel wide whatever the size.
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
  solid: { 2: "outline", 3: "net", 4: "quadrants with a shine", 5: "quadrants and shine circling" },
  team: { 2: "split", 3: "a border between the halves", 4: "thirds", 5: "the thirds turning" },
  premium: { 2: "segments", 3: "segmented gradient", 4: "gradient", 5: "the colors turning" },
};

/** How thick a ring's band is round a picture `size` pixels wide: never under 3px, so its look shows. */
export const ringBand = (size: number): number => Math.max(3, Math.round(size * 0.09));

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
}

/** The two halves of a team's split meet on a diagonal, like a team name's split. */
const SPLIT_FROM = 25;
/** A team ring's tier I: twelve panels, its first two colors in turn. */
function panels(a: string, b: string): string {
  return `repeating-conic-gradient(${a} 0 30deg,${b} 30deg 60deg)`;
}
/** A light that travels round the ring, its tail fading behind it. */
const TRAVELLING_LIGHT = "conic-gradient(transparent 0 62%,rgba(255,255,255,.75) 88%,transparent 100%)";
/** A shine held still at the top left of the ring, like a name's shine across the top of its letters. */
const SHINE = "conic-gradient(from 250deg,transparent 0,rgba(255,255,255,.75) 9%,transparent 21% 100%)";

/**
 * How a ring is drawn at a tier round a picture `size` pixels wide, as layers (null for no ring, or one that isn't
 * sold any more). Tier V is the only one that moves; with reduced motion it holds still (globals.css).
 */
export function ringArt(id: string | undefined, tier: Tier = 1, size = 44): RingArt | null {
  const ring = ringOf(id);
  if (!ring) return null;
  const c = ring.colors;
  switch (ring.kind) {
    case "kit":
      return { layers: [{ background: c[0] }] };
    case "solid": {
      const [color, dark] = c;
      if (tier === 1) return { layers: [{ background: color }] };
      if (tier === 2) {
        // An outline: a pale tint of its color a pixel wide along both edges of the band, like a name's outline.
        const edge = Math.min(0.34, 1 / ringBand(size));
        return { layers: [{ background: outlineTint(color) }, { background: color, band: [edge, 1 - edge] }] };
      }
      if (tier === 3) {
        // Net: a crosshatch of its dark shade over the color, the lines at least a pixel wide and four apart.
        const lines = (angle: number) =>
          `repeating-linear-gradient(${angle}deg,${dark} 0 max(1px,1.6%),transparent max(1px,1.6%) max(4px,6.5%))`;
        return { layers: [{ background: color }, { background: `${lines(45)},${lines(-45)}` }] };
      }
      // Four quadrants of the color with a shine on them; at V the quadrants turn left as the shine circles right.
      const quadrants = { background: color, mask: segments(4, size) };
      if (tier === 4) return { layers: [quadrants, { background: SHINE, light: true, mask: segments(4, size) }] };
      return {
        layers: [
          { ...quadrants, spin: "ccw" },
          { background: TRAVELLING_LIGHT, spin: "cw", light: true },
        ],
      };
    }
    case "team": {
      const [a, b, third] = c;
      if (tier === 1) return { layers: [{ background: panels(a, b) }] };
      if (tier === 2) return { layers: [{ background: `conic-gradient(from ${SPLIT_FROM}deg,${a} 0 50%,${b} 50%)` }] };
      // The split with a thin border of the third color where the halves meet (like a name's jersey stripes).
      if (tier === 3) {
        const w = gapDegrees(size, 1.5);
        const from = SPLIT_FROM - w / 2;
        return {
          layers: [
            { background: `conic-gradient(from ${SPLIT_FROM}deg,${a} 0 50%,${b} 50%)` },
            {
              background: `conic-gradient(from ${from}deg,${third} 0 ${w}deg,transparent ${w}deg 180deg,${third} 180deg ${180 + w}deg,transparent ${180 + w}deg)`,
            },
          ],
        };
      }
      const thirds = `conic-gradient(from ${SPLIT_FROM}deg,${a} 0 33.34%,${b} 33.34% 66.67%,${third} 66.67%)`;
      return { layers: [{ background: thirds, ...(tier === 5 ? { spin: "cw" as const } : {}) }] };
    }
    case "premium": {
      if (tier === 1) return { layers: [], beads: c };
      // About twelve segments, a whole number of times through the colors: at II each one solid color, at III the
      // gradient cut into them.
      const n = Math.max(1, Math.round(12 / c.length)) * c.length;
      if (tier === 2) {
        const step = 360 / n;
        const stops = Array.from(
          { length: n },
          (_, i) => `${c[i % c.length]} ${+(i * step).toFixed(2)}deg ${+((i + 1) * step).toFixed(2)}deg`,
        );
        return { layers: [{ background: `conic-gradient(${stops.join(",")})`, mask: segments(n, size) }] };
      }
      if (tier === 3) return { layers: [{ background: conic(c), mask: segments(n, size) }] };
      if (tier === 4) return { layers: [{ background: conic(c) }] };
      return { layers: [{ background: conic(c), spin: "cw" }] };
    }
  }
}

/** The width, in degrees, of a gap or border `px` pixels wide at the edge of a ring `size` pixels wide. */
function gapDegrees(size: number, px: number): number {
  return +((360 * px) / (Math.PI * size)).toFixed(2);
}

/**
 * A mask cutting a ring into `n` equal segments, the gap after each at least a pixel and a quarter wide at the
 * ring's edge (and never under a tenth of a segment), so the segments show at any size.
 */
export function segments(n: number, size: number): string {
  const step = 360 / n;
  const end = +(step - Math.max(step / 10, gapDegrees(size, 1.25))).toFixed(2);
  return `repeating-conic-gradient(#000 0 ${end}deg,transparent ${end}deg ${+step.toFixed(2)}deg)`;
}

/**
 * How many beads go round a ring whose band starts `inner` of the way out from the middle: as many as fit side by
 * side round the middle of the band, a whole number of times through the colors (`colors` of them).
 */
export function beadCount(colors: number, inner: number): number {
  const fit = Math.floor((Math.PI * (1 + inner)) / (1 - inner));
  return Math.max(colors, fit - (fit % colors));
}
