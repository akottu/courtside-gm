const KEY = (seed: string) => `cgm_connections_${seed}`;

/** The guesses this browser made on a Connections puzzle (today's survives a reload). */
export function readConnectionGuesses(seed: string): number[][] {
  try {
    const v = localStorage.getItem(KEY(seed));
    return v ? (JSON.parse(v) as number[][]) : [];
  } catch {
    return [];
  }
}

export function writeConnectionGuesses(seed: string, guesses: number[][]) {
  try {
    localStorage.setItem(KEY(seed), JSON.stringify(guesses));
  } catch {
    // Storage blocked: the puzzle just starts over on a reload.
  }
}
