import { NextResponse } from "next/server";
import { HttpError } from "@/server/apiServer";
import { authedUserOrGuest, handleGroup, type GroupBody } from "@/server/groupOps";
import { getAdminClient } from "@/server/supabaseAdmin";

// Every database read here is fresh: Next would otherwise keep a fetch whose URL repeats.
export const fetchCache = "force-no-store";

// Group moves; the logic lives in src/server/groupOps.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Group matches aren't set up on this server yet." }, { status: 503 });
  try {
    const userId = await authedUserOrGuest(db, request);
    const body = (await request.json().catch(() => null)) as GroupBody | null;
    if (!body || typeof body !== "object" || typeof (body as { op?: unknown }).op !== "string") {
      throw new HttpError(400, "Bad request.");
    }
    // Guests can only join/leave/bid/list/place — not create, invite, start, cancel, kick or play the CPUs
    if (
      userId.startsWith("guest-") &&
      [
        "create",
        "online_lobby",
        "invite",
        "start",
        "cancel",
        "kick",
        "cut_vs_cpus",
        "sealed_vs_cpus",
        "tag_vs_cpus",
      ].includes(body.op)
    ) {
      throw new HttpError(403, "Guests can't do that. Sign in to create or manage games.");
    }
    return NextResponse.json(await handleGroup(db, userId, body));
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[group] unexpected error:", err);
    return NextResponse.json({ error: "Something went wrong. Try again." }, { status: 500 });
  }
}
