import { NextResponse } from "next/server";
import { authedUser, HttpError } from "@/server/apiServer";
import { getAdminClient } from "@/server/supabaseAdmin";
import { recordRun } from "@/server/higherLower";
import { HL_RUN_LENGTH } from "@/domain/modes/higherLower";

export const fetchCache = "force-no-store";
export const runtime = "nodejs";

/**
 * POST { seed, guesses }: records the signed-in player's finished Higher or
 * Lower run (guesses: "higher" | "lower", in order). Returns { streak, counted, best }.
 */
export async function POST(request: Request) {
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Not configured." }, { status: 503 });
  try {
    const user = await authedUser(db, request);
    const body = (await request.json().catch(() => null)) as { seed?: unknown; guesses?: unknown } | null;
    const seed = typeof body?.seed === "string" ? body.seed : "";
    const guesses = Array.isArray(body?.guesses) ? body.guesses : null;
    if (
      !seed ||
      !guesses ||
      guesses.length === 0 ||
      guesses.length > HL_RUN_LENGTH ||
      !guesses.every((g) => g === "higher" || g === "lower")
    )
      throw new HttpError(400, "Bad request.");
    return NextResponse.json(await recordRun(db, user.id, seed, guesses as ("higher" | "lower")[]));
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[higher-lower] unexpected error:", err);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
