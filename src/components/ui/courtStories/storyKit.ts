import type { CSSProperties } from "react";
import { keyframes, type Stops } from "./storyKeyframes";

/**
 * Helpers for a Premium court's story (src/components/ui/courtStories). A story is told an act at a time (tiers III
 * to V) and every act ends with the same crossing: something sweeping across close to the camera, covering the whole
 * court, and the court is itself again once it has passed. Act 1 is just the crossing; act 2 adds what leads up to
 * it, act 3 the whole story. Times are in seconds from the start of the loop.
 *
 * Art is drawn around its own (0, 0) and placed with a parent `transform` attribute, so a CSS transform on it moves,
 * turns and scales it about that point (SVG's default transform origin).
 */

export type Acts = 1 | 2 | 3;
export const ON = "opacity:1";
export const OFF = "opacity:0";
/** When effects are still, a story holds this long before its crossing: the whole act on the court at once. */
export const STILL_BEFORE = 0.15;

/** When the crossing comes (`pass`), when it covers the court (the reset), and how long the loop runs. */
export interface Timing {
  pass: number;
  /** While the crossing covers everything: the story's pieces go, the court is itself again. */
  reset: { from: number; to: number };
  loop: number;
}

/**
 * A story's timing: the crossing starts after `lead` seconds of story (by act), takes `cross` seconds and covers the
 * court `cover` seconds in; then a moment of the plain court before the loop starts again.
 */
export function timing(acts: Acts, lead: Record<Acts, number>, cross: number, cover: number): Timing {
  const pass = lead[acts];
  return { pass, reset: { from: pass + cover - 0.15, to: pass + cover + 0.15 }, loop: pass + cross + 0.9 };
}

/** Shown from `at` (fading in over `fade`) until the crossing covers the court; `css` is kept throughout. */
export function stays(at: number, t: Timing, fade = 0.3, css = ""): Stops {
  const c = css ? `;${css}` : "";
  return [
    [at, `${OFF}${c}`],
    [at + fade, `${ON}${c}`],
    [t.reset.from, `${ON}${c}`],
    [t.reset.to, `${OFF}${c}`],
  ];
}

/**
 * A story's animations: `track(name, stops)` gives the style that runs one (its keyframes are collected for the
 * story's <style>), `css()` all of them. Names are prefixed with the story and act, so two courts on a page at
 * different tiers don't share keyframes.
 */
export function animations(prefix: string, t: Timing) {
  const frames: string[] = [];
  const track = (name: string, stops: Stops, timingFn = "linear", extra: CSSProperties = {}): CSSProperties => {
    frames.push(keyframes(`${prefix}-${name}`, t.loop, stops));
    return { animation: `${prefix}-${name} ${t.loop}s ${timingFn} infinite`, ...extra };
  };
  const little = littleLoops(prefix, t.loop);
  return { track, loop: little.loop, css: () => frames.join("") + little.css() };
}

/** A number from 0 to 1 for item i's trait k: the same on the server and in the browser. */
export const rand = (i: number, k: number) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** n + 1 points along the quadratic curve from a through control c to b. */
export function curve(a: [number, number], c: [number, number], b: [number, number], n = 8): [number, number][] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const s = i / n;
    const u = 1 - s;
    return [u * u * a[0] + 2 * u * s * c[0] + s * s * b[0], u * u * a[1] + 2 * u * s * c[1] + s * s * b[1]];
  });
}

/** Stops moving something along `points` from t0 to t1, evenly; `css` (an opacity, say) is added to each. */
export function along(points: [number, number][], t0: number, t1: number, css = ON, extra = ""): Stops {
  const step = (t1 - t0) / (points.length - 1);
  const e = extra ? ` ${extra}` : "";
  return points.map(([x, y], i) => [
    t0 + i * step,
    `${css};transform:translate(${x.toFixed(2)}px,${y.toFixed(2)}px)${e}`,
  ]);
}

/**
 * Stops walking something through waypoints [second, x, y, facing (1 right, -1 left)], shown from the first to the
 * last; `bob` adds a hop between waypoints (a run).
 */
export function route(points: [number, number, number, 1 | -1][], bob = 0): Stops {
  const at = (x: number, y: number, f: number) =>
    `transform:translate(${x.toFixed(2)}px,${y.toFixed(2)}px) scale(${f},1)`;
  const [t0, x0, y0, f0] = points[0];
  const [tn, xn, yn, fn] = points[points.length - 1];
  const stops: Stops = [[t0 - 0.01, `${OFF};${at(x0, y0, f0)}`]];
  points.forEach(([t, x, y, f], i) => {
    stops.push([t, `${ON};${at(x, y, f)}`]);
    const next = points[i + 1];
    if (bob && next && next[0] - t > 0.2 && (next[1] !== x || next[2] !== y)) {
      // Hops on the way, facing the way it's going.
      const hops = Math.max(1, Math.round((next[0] - t) / 0.22));
      const face = next[1] >= x ? 1 : -1;
      for (let h = 1; h < hops * 2; h++) {
        const s = h / (hops * 2);
        const lift = h % 2 ? bob : 0;
        stops.push([t + s * (next[0] - t), `${ON};${at(x + s * (next[1] - x), y + s * (next[2] - y) - lift, face)}`]);
      }
    }
  });
  stops.push([tn + 0.01, `${OFF};${at(xn, yn, fn)}`]);
  return stops;
}

/**
 * One turn of a little loop (a flicker, a sway, a raindrop's fall): [fraction 0 to 1, style]. The last stop may
 * differ from the first (a drop falls and starts again from the top). It can start at any of its stops, so a loop
 * that should start at many points needs stops there (the same style twice holds it).
 */
export type Cycle = [number, string][];

/**
 * A story's little loops, run inside the story's own loop: one that turns every `seconds` runs as that many turns
 * per story loop (the nearest whole number), starting at the stop nearest `ahead` seconds into a turn. Every time
 * any animation on the page starts over, the browser works out styles again on the main thread, which on a story
 * cost several milliseconds each time: loops of every length and start had it doing so nearly every frame. Folded
 * into the story's loop, everything starts over together, once a loop.
 */
export function littleLoops(prefix: string, storyLoop: number) {
  const frames = new Map<string, string>();
  const loop = (name: string, cycle: Cycle, seconds: number, easing = "linear", ahead = 0): CSSProperties => {
    const turns = Math.max(1, Math.round(storyLoop / seconds));
    const want = (((ahead / seconds) % 1) + 1) % 1;
    const starts = cycle.filter(([f]) => f < 1).map(([f]) => f);
    const gap = (f: number) => Math.min(Math.abs(f - want), 1 - Math.abs(f - want));
    const phase = starts.reduce((best, f) => (gap(f) < gap(best) ? f : best), starts[0]);
    const id = `${prefix}-${name}-${turns}-${Math.round(phase * 1000)}`;
    if (!frames.has(id)) frames.set(id, turnsFrames(id, cycle, turns, phase));
    return { animation: `${id} ${storyLoop}s ${easing} infinite` };
  };
  return { loop, css: () => Array.from(frames.values()).join("") };
}

/** Keyframes running `cycle` `turns` times, each turn starting from its stop at `phase`. */
function turnsFrames(id: string, cycle: Cycle, turns: number, phase: number): string {
  // The turn from `phase`: the stops after it, then (wrapping round: the end, then the start again) those before.
  const after = cycle.filter(([f]) => f >= phase).map(([f, css]): [number, string] => [f - phase, css]);
  const before = cycle.filter(([f]) => f <= phase).map(([f, css]): [number, string] => [f + 1 - phase, css]);
  const turn =
    phase > 0
      ? [...after.slice(0, -1), [1 - phase - 0.0005, after[after.length - 1][1]] as [number, string], ...before]
      : cycle;
  const pct = (f: number) => `${((f * 100) / turns).toFixed(3)}%`;
  const stops: string[] = [];
  for (let k = 0; k < turns; k++)
    turn.forEach(([f, css], j) => {
      // The end of one turn is the start of the next: only the last turn ends on 100%.
      if (j === turn.length - 1 && k < turns - 1 && turn[0][1] === css) return;
      const at = k + f;
      stops.push(`${pct(j === turn.length - 1 && k < turns - 1 ? at - 0.0005 : at)}{${css}}`);
    });
  return `@keyframes ${id}{${stops.join("")}}`;
}

/** How many pieces a line drawn on is cut into (drawnPieces, Drawn). */
export const PIECES = 10;

/**
 * A line drawn on (or taken back up) piece by piece. `stops` say how much of the line is hidden, as a
 * `stroke-dashoffset` from 1 (none of it drawn) to 0 (all of it) of a line with pathLength 1 and dasharray "1 1",
 * and maybe its opacity; the result is the stops for each of `n` pieces along it, each shown once the line has
 * reached its middle. Only opacity changes, so the browser draws it without the main thread: a moving dash kept
 * it working out every animation on the page again every frame.
 */
export function drawnPieces(stops: Stops, n = PIECES): Stops[] {
  const read = (css: string, prop: string, dflt: number) => {
    const m = css.match(new RegExp(`${prop}:\\s*([\\d.]+)`));
    return m ? parseFloat(m[1]) : dflt;
  };
  const points = stops.map(([s, css]) => ({ s, off: read(css, "stroke-dashoffset", 1), op: read(css, "opacity", 1) }));
  return Array.from({ length: n }, (_, j) => {
    // Shown once no more than this much of the line is hidden.
    const h = 1 - (j + 0.5) / n;
    const shown = (off: number) => off <= h + 1e-9;
    const out: Stops = [];
    points.forEach((p, i) => {
      out.push([p.s, `opacity:${shown(p.off) ? p.op : 0}`]);
      const q = points[i + 1];
      if (q && shown(p.off) !== shown(q.off) && q.off !== p.off) {
        const f = (h - p.off) / (q.off - p.off);
        const at = p.s + f * (q.s - p.s);
        const op = Number((p.op + f * (q.op - p.op)).toFixed(3));
        out.push([at - 0.001, `opacity:${shown(p.off) ? op : 0}`], [at, `opacity:${shown(q.off) ? op : 0}`]);
      }
    });
    return out;
  });
}

/** How many still frames a fire's rising texture is drawn in (Flicker). */
export const FIRE_FRAMES = 3;

/**
 * Each of a fire's `n` frames' turns: frame k shown for the k-th part of each turn, hidden the rest. A fire's
 * texture redrawn as it rises costs a full redraw every frame; drawn once per frame and shown a frame at a time
 * (Flicker), only opacity changes.
 */
export function fireFrames(n = FIRE_FRAMES): Cycle[] {
  const on = "opacity:1";
  const off = "opacity:0";
  const e = 0.001;
  return Array.from({ length: n }, (_, k): Cycle => {
    const from = k / n;
    const to = (k + 1) / n;
    if (k === 0)
      return [
        [0, on],
        [to - e, on],
        [to, off],
        [1, off],
      ];
    if (k === n - 1)
      return [
        [0, off],
        [from - e, off],
        [from, on],
        [1, on],
      ];
    return [
      [0, off],
      [from - e, off],
      [from, on],
      [to - e, on],
      [to, off],
      [1, off],
    ];
  });
}

/**
 * The moment each court's story holds on when effects are still (StoryStage's `still`), as a fraction of its loop,
 * for acts 1, 2 and 3 (tiers III, IV and V): picked frame by frame so each act shows what it adds (act 1 its crossing
 * coming on without covering the court; acts 2 and 3 their story at its fullest) and no two tiers look alike.
 */
const STILL_FRACTIONS: Record<string, [number, number, number]> = {
  finals: [0.45, 0.35, 0.6],
  "heat-check": [0.75, 0.5, 0.25],
  "ring-season": [0.35, 0.3, 0.75],
  usa: [0.5, 0.45, 0.55],
  "theme-park": [0.65, 0.35, 0.55],
  rucker: [0.65, 0.45, 0.55],
  "all-star": [0.65, 0.35, 0.35],
  gold: [0.45, 0.35, 0.45],
  midnight: [0.45, 0.55, 0.6],
  "hall-of-fame": [0.65, 0.45, 0.55],
  blacktop: [0.45, 0.45, 0.55],
  marble: [0.65, 0.45, 0.65],
};

/** Seconds into its loop a story holds on when effects are still (STILL_FRACTIONS); just before the crossing for one not listed. */
export function stillAt(story: string, acts: Acts, t: Pick<Timing, "pass" | "loop">): number {
  const f = STILL_FRACTIONS[story]?.[acts - 1];
  return f === undefined ? t.pass - STILL_BEFORE : f * t.loop;
}
