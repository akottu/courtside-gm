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
