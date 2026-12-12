import { NextResponse } from "next/server";
import { authedUser, HttpError } from "@/server/apiServer";
import { getAdminClient } from "@/server/supabaseAdmin";
import { recordBeat, recordBeatPractice } from "@/server/beatTheNumber";
import { currentDay } from "@/domain/progression/missions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * A player's try at Power Golf. POST { day, picks } (today's puzzle; five
 * player ids) or { puzzle, picks } (a practice one, "x~…") → { won, cost, par,
 * seriesResult, counted, rating }. Only the first try at each puzzle counts;
 * only today's goes on the day's board.
 */
export async function POST(request: Request) {
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Not configured." }, { status: 503 });
  try {
    const user = await authedUser(db, request);
    const body = (await request.json().catch(() => null)) as {
      day?: unknown;
      puzzle?: unknown;
      picks?: unknown;
    } | null;
    const picks = body?.picks;
    if (
      !body ||
      (typeof body.day !== "string" && typeof body.puzzle !== "string") ||
      !Array.isArray(picks) ||
      picks.length > 10 ||
      !picks.every((p) => Number.isInteger(p))
    ) {
      throw new HttpError(400, "Bad request.");
    }
    // A practice puzzle: rated, never on the day's board.
    if (typeof body.puzzle === "string")
      return NextResponse.json(await recordBeatPractice(db, user.id, body.puzzle, picks as number[], currentDay()));
    if (body.day !== currentDay()) throw new HttpError(409, "That puzzle is over. Here's today's.");
    return NextResponse.json(await recordBeat(db, user.id, body.day as string, picks as number[]));
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[beat-the-number] unexpected error:", err);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
