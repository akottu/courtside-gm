/**
 * A court story's timeline in seconds, turned into CSS keyframes over one loop: each element's stops are
 * [second, declarations], and every element runs for the whole loop so the acts stay in step. Anything before an
 * element's first stop or after its last holds that stop's look.
 */
export type Stops = [number, string][];

export function keyframes(name: string, loop: number, stops: Stops): string {
  const pct = (s: number) => `${Math.min(100, Math.max(0, (s / loop) * 100)).toFixed(3)}%`;
  const all: Stops = [[0, stops[0][1]], ...stops, [loop, stops[stops.length - 1][1]]];
  return `@keyframes ${name}{${all.map(([s, css]) => `${pct(s)}{${css}}`).join("")}}`;
}
