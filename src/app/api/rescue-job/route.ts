import { NextResponse } from "next/server";
import { authedUser, HttpError } from "@/server/apiServer";
import { getAdminClient } from "@/server/supabaseAdmin";
import { recordRescue, recordRescuePractice } from "@/server/rescueJob";
import { RESCUE_PASS, RESCUE_PLAYERS } from "@/domain/modes/rescueJob";
import { STARTING_BUDGET } from "@/domain/types";
import { currentDay } from "@/domain/progression/missions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** More moves than any draft can take (ties send a player round again). */
const MAX_MOVES = RESCUE_PLAYERS * 3;

/**
 * A player's try at Rescue Job. POST { day, moves } (today's rescue; each
 * move a bid in dollars, or -1 for a pass) or { puzzle, moves } (a practice
 * one, "x~…") → { won, seriesResult, teamScore, cpuScore, counted, rating }.
 * Only the first try at each rescue counts; only today's goes on the board.
 */
export async function POST(request: Request) {
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Not configured." }, { status: 503 });
  try {
    const user = await authedUser(db, request);
    const body = (await request.json().catch(() => null)) as {
      day?: unknown;
      puzzle?: unknown;
      moves?: unknown;
    } | null;
    const moves = body?.moves;
    if (
      !body ||
      (typeof body.day !== "string" && typeof body.puzzle !== "string") ||
      !Array.isArray(moves) ||
      moves.length > MAX_MOVES ||
      !moves.every((m) => Number.isInteger(m) && m >= RESCUE_PASS && m <= STARTING_BUDGET)
    ) {
      throw new HttpError(400, "Bad request.");
    }
    // A practice rescue: rated, never on the day's board.
    if (typeof body.puzzle === "string")
      return NextResponse.json(await recordRescuePractice(db, user.id, body.puzzle, moves as number[], currentDay()));
    if (body.day !== currentDay()) throw new HttpError(409, "That rescue is over. Here's today's.");
    return NextResponse.json(await recordRescue(db, user.id, body.day as string, moves as number[]));
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[rescue-job] unexpected error:", err);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
