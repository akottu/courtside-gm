import type { RatedOutcome } from "./dailyRatings";
import { postAsUser } from "./getAccessToken";

const BEST_KEY = "cgm_hl_best";
const DAILY_KEY = "cgm_hl_daily";

/** Sends a finished run to be recorded (signed in only). */
export function sendRun(seed: string, guesses: ("higher" | "lower")[]) {
  return postAsUser<{ streak: number; counted: boolean; best: number; rating?: RatedOutcome }>("/api/higher-lower", {
    seed,
    guesses,
  });
}

/** This browser's best streak (for anyone, signed in or not). */
export function readLocalBest(): number {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}
export function writeLocalBest(n: number) {
  try {
    localStorage.setItem(BEST_KEY, String(n));
  } catch {
    // Storage blocked (private window): the best just isn't remembered here.
  }
}

/** The day's run this browser already finished, as "<day>:<streak>". */
export function readDailyDone(day: string): number | null {
  try {
    const v = localStorage.getItem(DAILY_KEY);
    if (!v || !v.startsWith(`${day}:`)) return null;
    return Number(v.slice(day.length + 1));
  } catch {
    return null;
  }
}
export function writeDailyDone(day: string, streak: number) {
  try {
    localStorage.setItem(DAILY_KEY, `${day}:${streak}`);
  } catch {
    // Storage blocked: the day's run can be played again here, but only the first counts on the board.
  }
}
