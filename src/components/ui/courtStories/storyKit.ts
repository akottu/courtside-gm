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
  return { track, css: () => frames.join("") };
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
