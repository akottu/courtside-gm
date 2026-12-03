import { NextResponse } from "next/server";
import { authedUser, HttpError } from "@/server/apiServer";
import { getAdminClient } from "@/server/supabaseAdmin";
import { rewardGame } from "@/server/rewards";
import { linkModeWeekGame } from "@/server/modeWeek";
import type { RunSeries } from "@/domain/cpu/cpuRating";

// Every database read here is fresh: Next would otherwise keep a fetch whose URL repeats.
export const fetchCache = "force-no-store";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Coins, streak, missions and pool unlocks for a game the player just saved.
 * POST { gameId, flow: "cpu" | "mode", difficulty?, run?, gauntletRound?, modeWeekToken? }
 * Returns { total, breakdown, rating, modeWeek? } for the results screen;
 * modeWeek says whether the game became the player's ranked Mode of the Week try.
 */
export async function POST(request: Request) {
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Not configured." }, { status: 503 });

  try {
    const user = await authedUser(db, request);
    const body = (await request.json().catch(() => null)) as {
      gameId?: unknown;
      flow?: unknown;
      difficulty?: unknown;
      run?: unknown;
      gauntletRound?: unknown;
      modeWeekToken?: unknown;
    } | null;
    if (!body || typeof body.gameId !== "string" || (body.flow !== "cpu" && body.flow !== "mode")) {
      throw new HttpError(400, "Bad request.");
    }
    const difficulty = typeof body.difficulty === "string" ? body.difficulty : undefined;
    // Playoff Run vs CPUs: [{ tier, won }] per series played (checked against the saved game).
    const run = Array.isArray(body.run)
      ? (body.run as unknown[]).slice(0, 3).map((r) => ({
          tier: String((r as { tier?: unknown })?.tier ?? "") as RunSeries["tier"],
          won: (r as { won?: unknown })?.won === true,
        }))
      : undefined;
    // Gauntlet: the round this game was (checked against the saved games).
    const gauntletRound = typeof body.gauntletRound === "number" ? body.gauntletRound : undefined;
    const rewards = await rewardGame(db, user.id, body.gameId, body.flow, difficulty, run, gauntletRound);
    // Mode of the Week: the token from starting the week's draft makes this the ranked try.
    const token = typeof body.modeWeekToken === "string" && UUID.test(body.modeWeekToken) ? body.modeWeekToken : null;
    const modeWeek = token ? await linkModeWeekGame(db, user.id, body.gameId, token) : undefined;
    return NextResponse.json({ ...rewards, ...(modeWeek !== undefined ? { modeWeek } : {}) });
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[games/rewards] unexpected error:", err);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
