import { NextResponse } from "next/server";
import { authedUser, HttpError } from "@/lib/apiServer";
import { getAdminClient } from "@/lib/supabaseAdmin";
import { rewardGame } from "@/lib/rewards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Coins, streak, missions and pool unlocks for a game the player just saved.
 * POST { gameId, flow: "cpu" | "mode", difficulty? }
 * Returns { total, breakdown } for the results screen.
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
    } | null;
    if (!body || typeof body.gameId !== "string" || (body.flow !== "cpu" && body.flow !== "mode")) {
      throw new HttpError(400, "Bad request.");
    }
    const difficulty = typeof body.difficulty === "string" ? body.difficulty : undefined;
    return NextResponse.json(await rewardGame(db, user.id, body.gameId, body.flow, difficulty));
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[games/rewards] unexpected error:", err);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
