"use client";

import { parseDifficulty, type CpuDifficulty } from "@/domain/cpu/cpu";
import { isValidPoolId } from "@/domain/players/pools";
import { replayHref, replayMode } from "@/domain/modes/replay";
import { NEW_GAME_HREF } from "@/domain/modes/catalog";

/**
 * The last game set-up this browser played, so the home page's Play button
 * can repeat it in one tap. Saved whenever a game finishes; head-to-head
 * games are remembered as a CPU game in the same mode and pool, so Play
 * never drops anyone straight into a rated game.
 */
export interface LastSetup {
  /** A solo mode id: "standard", "blacktop", "full-gm", "deficit", "mystery", "nomination", "sunk-cost", "xfactor", "gauntlet", "playoff-run". */
  mode: string;
  category: string | null;
  difficulty: CpuDifficulty;
  at: number;
}

const KEY = "cgm:last-setup";
/** The last few different set-ups, newest first, for the home page's Recent row. */
const RECENT_KEY = "cgm:recent-setups";
const RECENT_MAX = 6;

/** Whether a set-up's mode can be played again (not a removed mode, a group mode or a puzzle). */
export const isReplayableMode = (mode: string) => replayMode(mode) !== null;

export const sameSetup = (a: Omit<LastSetup, "at">, b: Omit<LastSetup, "at">) =>
  a.mode === b.mode && (a.category ?? null) === (b.category ?? null) && a.difficulty === b.difficulty;

export function saveLastSetup(setup: Omit<LastSetup, "at">) {
  try {
    const entry = { ...setup, at: Date.now() };
    localStorage.setItem(KEY, JSON.stringify(entry));
    const recent = loadRecentSetups().filter((r) => !sameSetup(r, setup));
    localStorage.setItem(RECENT_KEY, JSON.stringify([entry, ...recent].slice(0, RECENT_MAX)));
  } catch {
    /* storage unavailable */
  }
}

export function loadRecentSetups(): LastSetup[] {
  try {
    const raw = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]") as LastSetup[];
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((s) => s && typeof s.mode === "string" && isReplayableMode(s.mode))
      .map((s) => ({
        ...s,
        difficulty: parseDifficulty(s.difficulty, "starter"),
        category: s.category && isValidPoolId(s.category) ? s.category : null,
      }));
  } catch {
    return [];
  }
}

export function loadLastSetup(): LastSetup | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as LastSetup;
    if (typeof s.mode !== "string" || !isReplayableMode(s.mode)) return null;
    return {
      ...s,
      difficulty: parseDifficulty(s.difficulty, "starter"),
      category: s.category && isValidPoolId(s.category) ? s.category : null,
    };
  } catch {
    return null;
  }
}

/** Where a set-up plays (src/domain/modes/replay.ts). One whose mode has no Play again opens the New game screen. */
export function setupHref(s: Pick<LastSetup, "mode" | "category" | "difficulty">): string {
  return replayHref(s) ?? NEW_GAME_HREF;
}
