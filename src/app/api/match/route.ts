import { NextResponse } from "next/server";
import { authedUser, HttpError } from "@/server/apiServer";
import { handleMatch, type MatchBody } from "@/server/matchServer";
import { MatchRuleError } from "@/domain/pvp/pvpEngine";
import { getAdminClient } from "@/server/supabaseAdmin";

// Every database read here is fresh: Next would otherwise keep a fetch whose URL repeats.
export const fetchCache = "force-no-store";

// Head-to-head moves; the logic lives in src/server/matchServer.
export const runtime = "nodejs";
export const maxDuration = 30;
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Head-to-head isn't set up on this server yet." }, { status: 503 });
  try {
    const user = await authedUser(db, request);
    const body = (await request.json().catch(() => null)) as MatchBody | null;
    if (!body || typeof body !== "object" || typeof (body as { op?: unknown }).op !== "string") {
      throw new HttpError(400, "Bad request.");
    }
    return NextResponse.json(await handleMatch(db, user.id, body));
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
    if (err instanceof MatchRuleError) return NextResponse.json({ error: err.message }, { status: 400 });
    console.error("[match] unexpected error:", err);
    return NextResponse.json({ error: "Something went wrong. Try again." }, { status: 500 });
  }
}
