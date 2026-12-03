import { NextResponse } from "next/server";
import { authedUser, HttpError } from "@/server/apiServer";
import { getAdminClient } from "@/server/supabaseAdmin";
import { attemptPuzzle } from "@/server/perfectPuzzles";

export const fetchCache = "force-no-store";
export const runtime = "nodejs";

/**
 * POST { puzzleId, picks }: scores the signed-in player's five (player ids) for
 * a Perfect Team puzzle. The first attempt at a puzzle is rated. Returns
 * { rated, score, best, result, rating, change, puzzleRating }.
 */
export async function POST(request: Request) {
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Not configured." }, { status: 503 });
  try {
    const user = await authedUser(db, request);
    const body = (await request.json().catch(() => null)) as { puzzleId?: unknown; picks?: unknown } | null;
    const puzzleId = typeof body?.puzzleId === "string" && body.puzzleId.length <= 80 ? body.puzzleId : "";
    const picks = Array.isArray(body?.picks) ? body.picks : [];
    if (!puzzleId || picks.length !== 5 || !picks.every((p) => Number.isInteger(p)))
      throw new HttpError(400, "Bad request.");
    return NextResponse.json(await attemptPuzzle(db, user.id, puzzleId, picks as number[]));
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[perfect-team/attempt] unexpected error:", err);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
