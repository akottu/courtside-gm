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

let seed: string | null = null;
const streams = new Map<string, () => number>();

/** Starts (or, with null, ends) seeded play. Always resets every stream. */
export function setSeed(next: string | null): void {
  seed = next;
  streams.clear();
}

/**
 * Restarts every stream whose name starts with `prefix`, so the next draws
 * repeat from the beginning. The series uses this so the same two lineups
 * always play the same series, however many series were simulated before.
 */
export function restartStreams(prefix: string): void {
  for (const key of Array.from(streams.keys())) if (key.startsWith(prefix)) streams.delete(key);
}

export function currentSeed(): string | null {
  return seed;
}

/** A float in [0, 1). `stream` names what the draw is for; ignored when unseeded. */
export function random(stream: string): number {
  if (seed === null) return Math.random();
  let next = streams.get(stream);
  if (!next) {
    next = mulberry32(hashString(`${seed}|${stream}`));
    streams.set(stream, next);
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

/**
 * Runs `fn` on its own seed and streams, then puts the game's back exactly
 * as they were. The CPU's look-ahead uses it so imagining a draft never
 * moves the real one's random draws (a coin flip it pictures isn't the one
 * that happens).
 */
export function isolated<T>(privateSeed: string, fn: () => T): T {
  const savedSeed = seed;
  const saved = new Map(streams);
  seed = privateSeed;
  streams.clear();
  try {
    return fn();
  } finally {
    seed = savedSeed;
    streams.clear();
    saved.forEach((v, k) => streams.set(k, v));
  }
}
