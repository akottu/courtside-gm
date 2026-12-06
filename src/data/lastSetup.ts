"use client";

import { parseDifficulty, type CpuDifficulty } from "@/domain/cpu/cpu";
import { isValidPoolId } from "@/domain/players/pools";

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

/** Modes that no longer have a page (Story Mode's /career, removed 2026-12-04): a set-up in one isn't offered again. */
const REMOVED_MODES: ReadonlySet<string> = new Set(["career"]);
export const isReplayableMode = (mode: string) => !REMOVED_MODES.has(mode);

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

/** Saved games' modes (games.mode) as the solo mode they'd replay as. */
export function soloModeOf(savedMode: string | undefined | null): string {
  if (!savedMode || savedMode === "cpu" || savedMode === "pvp_async" || savedMode === "pvp_live") return "standard";
  return savedMode;
}

/** Where a set-up plays. Modes that pick their own pools ignore `category`. */
export function setupHref(s: Pick<LastSetup, "mode" | "category" | "difficulty">): string {
  const q = new URLSearchParams();
  if (s.category) q.set("category", s.category);
  if (s.difficulty !== "starter") q.set("diff", s.difficulty);
  const qs = q.toString() ? `?${q.toString()}` : "";
  switch (s.mode) {
    case "standard":
      // No pool chosen: the draft page picks one you've unlocked.
      return s.category
        ? `/draft${qs}`
        : `/draft?category=random${s.difficulty !== "starter" ? `&diff=${s.difficulty}` : ""}`;
    case "xfactor":
      return `/x-factor${qs}`;
    case "gauntlet":
    case "playoff-run":
    case "cinderella":
    case "survivor":
      return `/${s.mode}`;
    default:
      return `/${s.mode}${qs}`;
  }
}
