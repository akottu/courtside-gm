import { NextResponse } from "next/server";
import { authedUser, HttpError } from "@/server/apiServer";
import { missionStatus } from "@/server/missions";
import { getAdminClient } from "@/server/supabaseAdmin";

// Every database read here is fresh: Next would otherwise keep a fetch whose URL repeats.
export const fetchCache = "force-no-store";

export const dynamic = "force-dynamic";

/**
 * POST: the caller's daily, weekly and monthly missions with how far along
 * each is, from everything they've played this period (drafts, daily
 * puzzles, group games). Pays any mission that's done and not yet paid, so a
 * puzzle or group game that finished one pays out here.
 */
export async function POST(request: Request) {
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Not configured." }, { status: 503 });
  try {
    const user = await authedUser(db, request);
    return NextResponse.json(await missionStatus(db, user.id, true));
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[missions] unexpected error:", err);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
