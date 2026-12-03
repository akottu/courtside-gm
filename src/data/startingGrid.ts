import type { GridGuess } from "@/domain/modes/startingGrid";

const KEY = (seed: string) => `cgm_grid_${seed}`;

/** The guesses this browser made on a grid (today's survives a reload). */
export function readGridGuesses(seed: string): GridGuess[] {
  try {
    const v = localStorage.getItem(KEY(seed));
    return v ? (JSON.parse(v) as GridGuess[]) : [];
  } catch {
    return [];
  }
}

export function writeGridGuesses(seed: string, guesses: GridGuess[]) {
  try {
    localStorage.setItem(KEY(seed), JSON.stringify(guesses));
  } catch {
    // Storage blocked: the grid just starts over on a reload.
  }
}
