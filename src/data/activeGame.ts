"use client";

import type { DraftState } from "@/domain/draft/draft";

/**
 * The game against the CPU this browser is in the middle of, saved at every
 * step so a refresh (or leaving and coming back) picks it up where it was.
 * While one is saved, no other game can start until it's finished or resigned
 * (src/components/play/ActiveGameGate). Cleared when the draft ends.
 */
export interface ActiveGame {
  /** The mode it's saved under ("cpu" for Standard, the Daily Draft and the Weekly Challenge). */
  mode: string;
  /** What to call it: "Blacktop", "the Weekly Challenge"… */
  label: string;
  /** The page it's played on, and the address that resumes it (with its query). */
  path: string;
  href: string;
  /** A solo run (Gauntlet, Survivor, Cinderella): it can't be resigned, only finished. */
  solo: boolean;
  /** The draft so far (Playoff Run's eight-GM draft is in `extra.state` instead). */
  draft?: DraftState;
  /** Whatever else the page needs to pick up where it was (Mystery's hints, the Daily Draft's date…). */
  extra?: Record<string, unknown>;
  /** When it was last saved (ms). */
  at: number;
}

const KEY = "cgm:active-game";
/** Fired on this page whenever the saved game changes (the storage event covers other tabs). */
export const ACTIVE_GAME_EVENT = "cgm:active-game";

const changed = () => {
  try {
    window.dispatchEvent(new Event(ACTIVE_GAME_EVENT));
  } catch {
    /* no window (server render): nothing listens */
  }
};

export function loadActiveGame(): ActiveGame | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const g = JSON.parse(raw) as ActiveGame;
    // A record from another version, or cut short: not a game to resume.
    if (!g || typeof g.mode !== "string" || typeof g.path !== "string" || !(g.draft?.phase || g.extra?.state)) {
      return null;
    }
    return g;
  } catch {
    return null;
  }
}

export function saveActiveGame(game: Omit<ActiveGame, "at">): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...game, at: Date.now() }));
  } catch {
    // Storage full or blocked (a private window): the game just isn't resumable after a refresh.
  }
  changed();
}

/** Forgets the saved game (finished or resigned). With `path`, only if it's the game on that page. */
export function clearActiveGame(path?: string): void {
  try {
    if (path !== undefined && loadActiveGame()?.path !== path) return;
    localStorage.removeItem(KEY);
  } catch {
    // Storage blocked: there was nothing saved to forget.
  }
  changed();
}
