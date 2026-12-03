import { NextResponse } from "next/server";
import { authedUser, HttpError } from "@/server/apiServer";
import { getAdminClient } from "@/server/supabaseAdmin";
import { nextPuzzle } from "@/server/perfectPuzzles";

export const fetchCache = "force-no-store";
export const runtime = "nodejs";

/** POST {}: the next rated Perfect Team puzzle for the signed-in player. Returns { id, rating }. */
export async function POST(request: Request) {
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Not configured." }, { status: 503 });
  try {
    const user = await authedUser(db, request);
    return NextResponse.json(await nextPuzzle(db, user.id));
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[perfect-team/next] unexpected error:", err);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
