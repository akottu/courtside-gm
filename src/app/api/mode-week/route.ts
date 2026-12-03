import { NextResponse } from "next/server";
import { authedUser, HttpError } from "@/server/apiServer";
import { getAdminClient } from "@/server/supabaseAdmin";
import { startModeWeek } from "@/server/modeWeek";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Starting this week's Mode of the Week draft. POST { week } →
 * { ranked: true, token } the first time (save the game with the token and it
 * counts), or { ranked: false, played } after that (practice).
 */
export async function POST(request: Request) {
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Not configured." }, { status: 503 });
  try {
    const user = await authedUser(db, request);
    const body = (await request.json().catch(() => null)) as { week?: unknown } | null;
    if (!body || typeof body.week !== "string" || body.week.length > 10) throw new HttpError(400, "Bad request.");
    return NextResponse.json(await startModeWeek(db, user.id, body.week, new Date()));
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[mode-week] unexpected error:", err);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
