/** Starting this week's Mode of the Week draft (POST /api/mode-week; src/server/modeWeek.ts). */
import { postAsUser } from "./getAccessToken";

export type ModeWeekStartResult =
  | { ok: true; ranked: true; token: string }
  | { ok: true; ranked: false; played: boolean }
  | { ok: false; error: string };

/** The first start of the week gets the token that makes the game count; later ones are practice. */
export async function startModeWeekTry(week: string): Promise<ModeWeekStartResult> {
  const r = await postAsUser<{ ranked?: boolean; token?: string; played?: boolean }>("/api/mode-week", { week });
  if (!r.ok) return r;
  return r.ranked && typeof r.token === "string"
    ? { ok: true, ranked: true, token: r.token }
    : { ok: true, ranked: false, played: r.played === true };
}

/**
 * The ranked try's token, kept for the browser tab: a reload (or the phone
 * reopening the tab) mid-draft would otherwise ask again and be told the try
 * is taken, and the game would save as practice. Per player, week and day.
 */
const tokenKey = (userId: string, week: string, day: string) => `cgm-mode-week-token:${userId}:${week}:${day}`;

export function keptModeWeekToken(userId: string, week: string, day: string): string | null {
  try {
    return sessionStorage.getItem(tokenKey(userId, week, day));
  } catch {
    return null; // storage blocked: the token lives for the page only, as before
  }
}

export function keepModeWeekToken(userId: string, week: string, day: string, token: string): void {
  try {
    sessionStorage.setItem(tokenKey(userId, week, day), token);
  } catch {
    // storage blocked: the token lives for the page only, as before
  }
}
