import { NextResponse } from "next/server";
import { authedUser, HttpError } from "@/server/apiServer";
import { getAdminClient } from "@/server/supabaseAdmin";
import { saveCpuGame } from "@/server/gameSave";

// Every database read here is fresh: Next would otherwise keep a fetch whose URL repeats.
export const fetchCache = "force-no-store";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Saves a signed-in player's finished game against the CPU (src/server/gameSave).
 * POST the game's columns (mode, category, rosters, ratings, series_result, …).
 * Returns { id }; the browser then claims its rewards (/api/games/rewards).
 * 403 for a mode the player hasn't opened.
 */
export async function POST(request: Request) {
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Not configured." }, { status: 503 });

  try {
    const user = await authedUser(db, request);
    const body = (await request.json().catch(() => null)) as unknown;
    const id = await saveCpuGame(db, user.id, body, new Date());
    return NextResponse.json({ id });
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[games] unexpected error:", err);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
