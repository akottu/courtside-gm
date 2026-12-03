import { NextResponse } from "next/server";
import { authedUser, HttpError } from "@/server/apiServer";
import { getAdminClient } from "@/server/supabaseAdmin";
import { recordBeat } from "@/server/beatTheNumber";
import { currentDay } from "@/domain/progression/missions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * A player's try at today's Beat the Number. POST { day, picks } (five player
 * ids) → { won, cost, par, seriesResult, counted }. Only today's puzzle, and
 * only the first try counts.
 */
export async function POST(request: Request) {
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Not configured." }, { status: 503 });
  try {
    const user = await authedUser(db, request);
    const body = (await request.json().catch(() => null)) as { day?: unknown; picks?: unknown } | null;
    const picks = body?.picks;
    if (
      !body ||
      typeof body.day !== "string" ||
      !Array.isArray(picks) ||
      picks.length > 10 ||
      !picks.every((p) => Number.isInteger(p))
    ) {
      throw new HttpError(400, "Bad request.");
    }
    if (body.day !== currentDay()) throw new HttpError(409, "That puzzle is over. Here's today's.");
    return NextResponse.json(await recordBeat(db, user.id, body.day, picks as number[]));
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[beat-the-number] unexpected error:", err);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
