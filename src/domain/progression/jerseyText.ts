/**
 * A jersey's lettering as data (components/ui/JerseySvg draws it): the number on a line and the word (a team name,
 * EAST or WEST, a GM's name) arched over it. A page sets them as SVG text in the jersey's font; the link-preview
 * cards, whose renderer can't use the page's fonts, trace the same letters into outlines (server/share).
 */
import type { JerseyFont } from "./jerseyFonts";

export type Point = readonly [number, number];

/** A quadratic arc the word sits on, with its length (for centering and squeezing the word). */
export interface JerseyArc {
  readonly a: Point;
  readonly c: Point;
  readonly b: Point;
  readonly d: string;
  readonly length: number;
}

const STEPS = 64;
const at = (arc: Pick<JerseyArc, "a" | "c" | "b">, t: number): [number, number] => [
  (1 - t) ** 2 * arc.a[0] + 2 * (1 - t) * t * arc.c[0] + t ** 2 * arc.b[0],
  (1 - t) ** 2 * arc.a[1] + 2 * (1 - t) * t * arc.c[1] + t ** 2 * arc.b[1],
];

export function jerseyArc(a: Point, c: Point, b: Point): JerseyArc {
  let length = 0;
  let [px, py] = a;
  for (let i = 1; i <= STEPS; i++) {
    const [x, y] = at({ a, c, b }, i / STEPS);
    length += Math.hypot(x - px, y - py);
    [px, py] = [x, y];
  }
  return { a, c, b, d: `M${a[0]} ${a[1]} Q${c[0]} ${c[1]} ${b[0]} ${b[1]}`, length };
}

/** The word's arc across the chest, and the higher, tighter one in the avatar ring. */
export const WORD_ARC = jerseyArc([27, 47], [50, 33], [73, 47]);
export const DISC_WORD_ARC = jerseyArc([29, 40], [50, 29], [71, 40]);

/** The point `dist` along an arc and the direction it runs there (radians); past an end, along the end's tangent. */
export function pointOnArc(arc: JerseyArc, dist: number): { x: number; y: number; angle: number } {
  let walked = 0;
  let prev = at(arc, 0);
  for (let i = 1; i <= STEPS; i++) {
    const next = at(arc, i / STEPS);
    const seg = Math.hypot(next[0] - prev[0], next[1] - prev[1]);
    if (walked + seg >= dist || i === STEPS) {
      const f = seg ? (dist - walked) / seg : 0;
      return {
        x: prev[0] + (next[0] - prev[0]) * f,
        y: prev[1] + (next[1] - prev[1]) * f,
        angle: Math.atan2(next[1] - prev[1], next[0] - prev[0]),
      };
    }
    walked += seg;
    prev = next;
  }
  return { x: arc.b[0], y: arc.b[1], angle: 0 };
}

/** The number: centered on x, its middle (half the x-height above the baseline) at y. */
export interface JerseyLine {
  readonly kind: "line";
  readonly text: string;
  readonly font: JerseyFont;
  readonly size: number;
  readonly x: number;
  readonly y: number;
}

/**
 * The word on its arc, letter-spaced by `spacing` (em). Centered, or, when `fitted` is set, squeezed to that length
 * (letters and gaps alike) and started where it must to be centered.
 */
export interface JerseyArcText {
  readonly kind: "arc";
  readonly text: string;
  readonly font: JerseyFont;
  readonly size: number;
  readonly arc: JerseyArc;
  readonly spacing: number;
  readonly fitted: number | null;
}

export type JerseyText = JerseyLine | JerseyArcText;

/** Traces a piece of lettering into an SVG path (the cards' stand-in for setting it in the font). */
export type LetteringOutliner = (text: JerseyText) => string;

/**
 * Where each letter of the word goes: the arc distance of its center and how much it's squeezed. `advances` are
 * the letters' widths (font units scaled to the size, kerning folded in), before letter spacing.
 */
export function arcLayout(
  text: Pick<JerseyArcText, "arc" | "spacing" | "fitted" | "size">,
  advances: readonly number[],
): { center: number; squeeze: number }[] {
  const gap = text.spacing * text.size;
  const natural = advances.reduce((sum, a) => sum + a + gap, 0);
  const squeeze = text.fitted && natural > 0 ? text.fitted / natural : 1;
  const start = text.fitted ? (text.arc.length - text.fitted) / 2 : (text.arc.length - natural) / 2;
  let walked = start;
  return advances.map((a) => {
    const center = walked + (a * squeeze) / 2;
    walked += (a + gap) * squeeze;
    return { center, squeeze };
  });
}
