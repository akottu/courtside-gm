import { NextResponse } from "next/server";
import { authedUser, HttpError } from "@/server/apiServer";
import { getAdminClient } from "@/server/supabaseAdmin";
import { parseGridGuesses, rateGrid } from "@/server/dailyPuzzles";
import { currentDay } from "@/domain/progression/missions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Rates a finished try at today's Starting Five Grid. POST { day, guesses }
 * ([{ row, col, playerId }]) → { filled, rating }. Only today's grid, and
 * only the first try moves the ratings.
 */
export async function POST(request: Request) {
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Not configured." }, { status: 503 });
  try {
    const user = await authedUser(db, request);
    const body = (await request.json().catch(() => null)) as { day?: unknown; guesses?: unknown } | null;
    if (!body || typeof body.day !== "string") throw new HttpError(400, "Bad request.");
    const guesses = parseGridGuesses(body.guesses);
    if (body.day !== currentDay()) throw new HttpError(409, "That grid is over. Here's today's.");
    return NextResponse.json(await rateGrid(db, user.id, body.day, guesses));
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[starting-grid] unexpected error:", err);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
