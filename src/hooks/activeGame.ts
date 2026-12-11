"use client";

import { useEffect, useState } from "react";
import { ACTIVE_GAME_EVENT, clearActiveGame, loadActiveGame, saveActiveGame, type ActiveGame } from "@/data/activeGame";
import type { DraftState } from "@/domain/draft/draft";

/** Which game a draft page is playing, for saving it as you go (src/data/activeGame). */
export interface GameIdentity {
  /** The mode it's saved under ("cpu" for Standard). */
  mode: string;
  /** What to call it ("Blacktop", "the Weekly Challenge"…). */
  label: string;
  /** A solo run: it can't be resigned, only finished. */
  solo?: boolean;
}

/**
 * Saves this page's draft at every step, so a refresh picks it up where it was,
 * and forgets it once the draft is done. Never overwrites another page's
 * unfinished game: while one is saved, the gate keeps this page from starting.
 */
export function useSaveActiveGame(
  game: GameIdentity | undefined,
  draft: DraftState | null,
  extra?: Record<string, unknown>,
): void {
  const extraKey = extra ? JSON.stringify(extra) : "";
  useEffect(() => {
    if (!game || !draft) return;
    const path = window.location.pathname;
    const saved = loadActiveGame();
    if (saved && saved.path !== path) return;
    if (draft.phase === "done") {
      if (saved) clearActiveGame(path);
      return;
    }
    saveActiveGame({
      mode: game.mode,
      label: game.label,
      solo: game.solo === true,
      path,
      href: `${path}${window.location.search}`,
      draft,
      ...(extraKey ? { extra: JSON.parse(extraKey) as Record<string, unknown> } : {}),
    });
  }, [game?.mode, game?.label, game?.solo, draft, extraKey]); // eslint-disable-line react-hooks/exhaustive-deps
}

/**
 * For a game that isn't one draft against one CPU (Playoff Run's eight-GM
 * draft): saves `state` at every step while it's being drafted, and forgets
 * it once `done`. Picked back up from `extra.state` (resumableGame).
 */
export function useSaveActiveState(game: GameIdentity, state: unknown, done: boolean): void {
  useEffect(() => {
    if (state === null || state === undefined) return;
    const path = window.location.pathname;
    const saved = loadActiveGame();
    if (saved && saved.path !== path) return;
    if (done) {
      if (saved) clearActiveGame(path);
      return;
    }
    saveActiveGame({
      mode: game.mode,
      label: game.label,
      solo: game.solo === true,
      path,
      href: `${path}${window.location.search}`,
      extra: { state },
    });
  }, [game.mode, game.label, game.solo, state, done]);
}

/** This page's unfinished game in `mode`, to pick up instead of starting a new one (null: start one). */
export function resumableGame(mode: string): (ActiveGame & { draft: DraftState }) | null {
  const saved = loadActiveGame();
  return saved?.draft && saved.mode === mode && saved.path === window.location.pathname
    ? (saved as ActiveGame & { draft: DraftState })
    : null;
}

/** This page's unfinished game in `mode` saved with useSaveActiveState: its state, to pick up (null: start one). */
export function resumableState(mode: string): unknown {
  const saved = loadActiveGame();
  return saved && saved.mode === mode && saved.path === window.location.pathname ? (saved.extra?.state ?? null) : null;
}

/** The unfinished game saved in this browser, kept up to date (null until mounted, and with none). */
export function useActiveGame(): ActiveGame | null {
  const [game, setGame] = useState<ActiveGame | null>(null);
  useEffect(() => {
    const read = () => setGame(loadActiveGame());
    read();
    window.addEventListener(ACTIVE_GAME_EVENT, read);
    window.addEventListener("storage", read);
    return () => {
      window.removeEventListener(ACTIVE_GAME_EVENT, read);
      window.removeEventListener("storage", read);
    };
  }, []);
  return game;
}

/** Asks the gate to say there's a game to finish first (src/components/play/ActiveGameGate). */
export const FINISH_FIRST_EVENT = "cgm:finish-first";

/**
 * Before starting a new match online, with a friend or in a group: false (and
 * the gate shows the game to finish) while a game against the CPU is unfinished.
 */
export function requireNoActiveGame(): boolean {
  if (!loadActiveGame()) return true;
  window.dispatchEvent(new Event(FINISH_FIRST_EVENT));
  return false;
}

export type { ActiveGame };

/** Resigns the unfinished game against the CPU (a loss, no coins): its saved game's id, or null (src/data/resignGame). */
export { resignGame } from "@/data/resignGame";
