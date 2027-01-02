/**
 * What the database's mode columns hold, and the mode each stands for: the one place these stored values are read.
 * - games.mode: "cpu" is a Standard game against the CPU; "pvp_async" and "pvp_live" are head-to-head games (their
 *   own mode is in match_mode); "group" is a group game's history row; anything else is the mode's own id.
 * - matches.mode: null is Standard; anything else is the mode's id.
 */

/** games.mode for a Standard game against the CPU. */
export const CPU_GAME = "cpu";
/** games.mode for a game against another GM, played a day a move or live. */
export const HEAD_TO_HEAD_MODES: readonly string[] = ["pvp_async", "pvp_live"];
const HEAD_TO_HEAD: ReadonlySet<string> = new Set(HEAD_TO_HEAD_MODES);
/** The Standard mode's id. */
const STANDARD = "standard";

/** A game against another GM (everything else, in any mode, was against the CPU). */
export const isHeadToHead = (g: { mode?: string | null }) => HEAD_TO_HEAD.has(g.mode ?? "");

/** A Standard game against the CPU. */
export const isCpuGame = (g: { mode?: string | null }) => g.mode === CPU_GAME;

/** The mode id a games.mode stands for: "cpu" (or nothing) is Standard; every other value is its own id. */
export function modeIdOfSave(stored: string | null | undefined): string {
  return !stored || stored === CPU_GAME ? STANDARD : stored;
}

/** A saved game's mode as the solo mode it plays again as: CPU and head-to-head games are Standard. */
export function soloModeOf(stored: string | null | undefined): string {
  return HEAD_TO_HEAD.has(stored ?? "") ? STANDARD : modeIdOfSave(stored);
}

/** What matches.mode holds for a mode: null for Standard, else its id. */
export function storedMatchMode<T extends string>(id: T): T | null {
  return id === STANDARD ? null : id;
}
