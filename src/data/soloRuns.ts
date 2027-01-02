/**
 * A solo run kept in this browser between visits (Gauntlet, Cinderella, Survivor): the run in play, under its own
 * key, and the best run so far. Storage that refuses (a private window, storage off) just keeps nothing: the run
 * plays on, it won't be there after a reload.
 */

export interface RunStore<T> {
  /** The run in play, if one is kept and it reads as one (`isRun`); null otherwise. */
  load(): T | null;
  save(run: T): void;
  clear(): void;
  /** The best run so far (0 for none). */
  best(): number;
  /** Keeps `n` as the best if it beats it. */
  saveBest(n: number): void;
}

/** The store for one kind of run. `isRun` says whether what was read back is a run still worth resuming. */
export function runStore<T>(runKey: string, bestKey: string, isRun: (data: T) => boolean): RunStore<T> {
  const best = (): number => {
    try {
      return Number(localStorage.getItem(bestKey)) || 0;
    } catch {
      return 0; // storage refused: no best kept
    }
  };
  return {
    load: () => {
      try {
        const raw = localStorage.getItem(runKey);
        if (!raw) return null;
        const data = JSON.parse(raw) as T;
        if (isRun(data)) return data;
      } catch {
        // unreadable or refused: treated as no run kept
      }
      return null;
    },
    save: (run) => {
      try {
        localStorage.setItem(runKey, JSON.stringify(run));
      } catch {
        // storage refused: the run isn't kept (see the file comment)
      }
    },
    clear: () => {
      try {
        localStorage.removeItem(runKey);
      } catch {
        // storage refused: nothing was kept to clear
      }
    },
    best,
    saveBest: (n) => {
      try {
        if (n > best()) localStorage.setItem(bestKey, String(n));
      } catch {
        // storage refused: the best isn't kept
      }
    },
  };
}
