import "server-only";
import { NextResponse } from "next/server";
import { HttpError, optionalUser } from "@/server/apiServer";
import { getAdminClient } from "@/server/supabaseAdmin";
import { callerKey, rateLimiter } from "@/server/rateLimit";
import type { ChallengeCaller } from "@/server/lineupChallenges";
import type { SupabaseClient } from "@supabase/supabase-js";

/** A challenge request's body is small: ten players, five spots and a score. */
const MAX_BODY = 8_000;
/** Challenges and tries per caller: far more than anyone plays, far less than a script would send. */
const limited = rateLimiter({ perMinute: 10, perDay: 200 });

/**
 * The shared frame of the two challenge routes: open to guests, so the caller is a signed-in player when a token is
 * sent and a guest otherwise; a size cap and a per-caller limit; errors as `{ error }` with their status.
 */
export async function challengeRoute(
  request: Request,
  run: (db: SupabaseClient, caller: ChallengeCaller, body: unknown) => Promise<string>,
): Promise<Response> {
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Not configured." }, { status: 503 });
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY) throw new HttpError(413, "That's too much to save.");
    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      throw new HttpError(400, "That isn't a draft.");
    }
    const user = await optionalUser(db, request);
    if (limited(user?.id ?? callerKey(request))) throw new HttpError(429, "Slow down a little and try again.");
    const id = await run(db, user ? { kind: "player", id: user.id } : { kind: "guest" }, body);
    return NextResponse.json({ id });
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[challenges] unexpected error:", err);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
