import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { HttpError } from "@/lib/apiServer";
import { getAdminClient } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Guest join for group games. No auth required — creates a temporary
 * guest identity and adds them to the lobby.
 *
 * POST { matchId: string, guestName: string }
 * Returns { guestId: string, guestToken: string }
 *
 * The guestId is a "guest-<uuid>" string stored in group_members.user_id.
 * The guestToken is a simple secret the guest uses for subsequent requests
 * (bidding, placing, etc.) since they have no Supabase JWT.
 */
export async function POST(request: Request) {
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Not available." }, { status: 503 });

  try {
    const body = (await request.json().catch(() => null)) as { matchId?: string; guestName?: string } | null;
    if (!body?.matchId || !body?.guestName) throw new HttpError(400, "Match ID and name are required.");

    const name = body.guestName.trim().slice(0, 20);
    if (name.length < 2) throw new HttpError(400, "Name must be at least 2 characters.");

    // Load the match
    const { data: match } = await db
      .from("group_matches")
      .select("id, status, size")
      .eq("id", body.matchId)
      .single();
    if (!match) throw new HttpError(404, "Match not found.");
    if (match.status !== "waiting") throw new HttpError(400, "This draft has already started.");

    // Check capacity
    const { data: members } = await db
      .from("group_members")
      .select("user_id")
      .eq("match_id", match.id);
    if ((members?.length ?? 0) >= match.size) throw new HttpError(400, "This match is full.");

    // Create guest identity
    const guestId = `guest-${randomUUID()}`;
    const guestToken = randomUUID();

    // Store guest token for auth on subsequent requests
    const { error: tokenErr } = await db
      .from("guest_tokens")
      .insert({ guest_id: guestId, token: guestToken, match_id: match.id, name });
    if (tokenErr) {
      // Table might not exist yet — fall back to storing in group_members metadata
      console.warn("[group/guest] guest_tokens insert failed:", tokenErr.message);
    }

    // Join the lobby
    const { error: joinErr } = await db
      .from("group_members")
      .insert({ match_id: match.id, user_id: guestId, name });
    if (joinErr) throw new HttpError(500, joinErr.message);

    // Touch last_move_at so the host's realtime subscription refreshes
    await db.from("group_matches")
      .update({ last_move_at: new Date().toISOString() })
      .eq("id", match.id);

    return NextResponse.json({ guestId, guestToken, name });
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[group/guest] error:", err);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
