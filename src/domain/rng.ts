/**
 * The game's one source of randomness.
 *
 * A normal game uses Math.random. A weekly challenge sets a seed, and then
 * every draw comes from a named stream derived from that seed, so everyone
 * playing the same week gets the same player pool, the same CPU valuation of
 * each player, and the same game-by-game swings in the series.
 *
 * Streams are keyed by what the draw is *for* (the pool, the CPU's bid on a
 * given player, game 3 of the series) rather than by call order. That way two
 * players who bid differently still face the same CPU on every player, and the
 * same lineup always produces the same series: the only thing that differs
 * between two entries is the decisions each GM made.
 */

/**
 * Where draws come from right now: a seed and its streams, or unseeded
 * (Math.random). Only withSeed and seedBrowserGame change it.
 */
interface Scope {
  seed: string | null;
  streams: Map<string, () => number>;
}
let scope: Scope = { seed: null, streams: new Map() };

/**
 * Runs `fn` with `seed`, then puts back exactly what was there before (an
 * outer seed, a browser game's seed, or none). This is the only way to seed
 * on the server and in tests.
 *
 * `fn` must be synchronous. A seed set across an `await` would leak into
 * whatever else the server runs in the meantime (another request), so an
 * async `fn` is a type error, and throws if it gets through.
 */
export function withSeed<T>(seed: string, fn: () => T extends PromiseLike<unknown> ? never : T): T {
  const saved = scope;
  scope = { seed, streams: new Map() };
  let result: T;
  try {
    result = fn() as T;
  } finally {
    scope = saved;
  }
  if (result !== null && typeof result === "object" && typeof (result as { then?: unknown }).then === "function") {
    throw new Error("withSeed: fn returned a promise. Seed only synchronous work; do the awaits outside.");
  }
  return result;
}

/**
 * Browser only: the game this page is playing draws from `seed` until the
 * next call (null: unseeded, Math.random). The browser plays one game at a
 * time, so a page-wide seed is safe there. On the server this does nothing:
 * server code seeds with withSeed.
 */
export function seedBrowserGame(seed: string | null): void {
  if (typeof window === "undefined") return;
  scope = { seed, streams: new Map() };
}

/**
 * Restarts every stream whose name starts with `prefix`, so the next draws
 * repeat from the beginning. The series uses this so the same two lineups
 * always play the same series, however many series were simulated before.
 */
export function restartStreams(prefix: string): void {
  for (const key of Array.from(scope.streams.keys())) if (key.startsWith(prefix)) scope.streams.delete(key);
}

export function currentSeed(): string | null {
  return scope.seed;
}

/** A float in [0, 1). `stream` names what the draw is for; ignored when unseeded. */
export function random(stream: string): number {
  if (scope.seed === null) return Math.random();
  let next = scope.streams.get(stream);
  if (!next) {
    next = mulberry32(hashString(`${scope.seed}|${stream}`));
    scope.streams.set(stream, next);
  }
  return next();
}

// FNV-1a: a stable 32-bit hash of the stream key.
function hashString(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

// Small, fast, well-distributed 32-bit PRNG. Plenty for a game.
function mulberry32(a: number): () => number {
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
