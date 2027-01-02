/**
 * Play again: where a finished set-up (a saved game, or the last game this browser played) is played again. One rule
 * for every mode, from its catalog entry: a pool mode plays the same pool vs the CPU at the same level again, a run
 * starts over. Deficit keeps its pool like every other pool mode (the owner's choice, 2027-01-02).
 */
import { MODE_CATALOG, type ModeInfo } from "./catalog";

/** A set-up to play again: a mode id as the catalog has it, its pool (null: a random one) and the CPU's level (none: Starter). */
export interface ReplaySetup {
  mode: string;
  category: string | null;
  difficulty?: string;
}

/** The level a set-up starts at when its link doesn't say. */
const DEFAULT_LEVEL = "starter";

/** Saved games' modes whose page was folded into another mode's (next.config.mjs redirects the old paths). */
const FOLDED_INTO: Readonly<Record<string, string>> = { "open-book": "give-and-take", mulligan: "locker-room" };

const BY_ID = new Map(MODE_CATALOG.map((m) => [m.id, m]));

/** The catalog entry a mode is played again as, or null when it has no Play again (group modes, puzzles, removed modes). */
export function replayMode(mode: string): ModeInfo | null {
  const info = BY_ID.get(FOLDED_INTO[mode] ?? mode);
  return info?.replay ? info : null;
}

/** Saved games' modes (games.mode) that are Standard games: vs the CPU ("cpu") and head-to-head. */
const SAVED_AS_STANDARD: ReadonlySet<string> = new Set(["cpu", "pvp_async", "pvp_live"]);

/** A saved game's mode (games.mode) as the solo mode it plays again as: CPU and head-to-head games are Standard. */
export function soloModeOf(savedMode: string | undefined | null): string {
  return !savedMode || SAVED_AS_STANDARD.has(savedMode) ? "standard" : savedMode;
}

/**
 * Where a set-up plays again, or null when its mode has none. `savedGame`: it's Play again on a saved game, so the
 * draft page doesn't ask for the pool's unlock again (the player just played it).
 */
export function replayHref(setup: ReplaySetup, { savedGame = false }: { savedGame?: boolean } = {}): string | null {
  const info = replayMode(setup.mode);
  if (!info) return null;
  const [path, own = ""] = info.href.split("?");
  if (info.replay === "run") return path;
  // The mode's own link (Standard's picks a random pool), with this set-up's pool and level.
  const q = new URLSearchParams(own);
  if (setup.category) q.set("category", setup.category);
  if (setup.difficulty && setup.difficulty !== DEFAULT_LEVEL) q.set("diff", setup.difficulty);
  if (savedGame) q.set("replay", "1");
  const qs = q.toString();
  return qs ? `${path}?${qs}` : path;
}
