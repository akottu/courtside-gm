import { NextRequest, NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/group/state?id=<matchId>
 *
 * Returns group match + members for a guest poller.
 * Requires X-Guest-Id and X-Guest-Token headers.
 */
export async function GET(request: NextRequest) {
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Not available." }, { status: 503 });

  const matchId = request.nextUrl.searchParams.get("id");
  if (!matchId) return NextResponse.json({ error: "Missing match id." }, { status: 400 });

  const guestId = request.headers.get("x-guest-id");
  const guestToken = request.headers.get("x-guest-token");

  if (!guestId || !guestToken) {
    return NextResponse.json({ error: "Guest auth required." }, { status: 401 });
  }

  // Verify guest token
  const { data: guest } = await db
    .from("guest_tokens")
    .select("guest_id")
    .eq("guest_id", guestId)
    .eq("token", guestToken)
    .eq("match_id", matchId)
    .maybeSingle();

  if (!guest) {
    return NextResponse.json({ error: "Invalid guest session." }, { status: 403 });
  }

  // Fetch match
  const { data: match } = await db
    .from("group_matches")
    .select("*")
    .eq("id", matchId)
    .single();

  if (!match) {
    return NextResponse.json({ error: "Match not found." }, { status: 404 });
  }

  // Fetch members
  const { data: members } = await db
    .from("group_members")
    .select("user_id, name, submitted, bid_turn, misses, cpu, place, rating_change, joined_at")
    .eq("match_id", matchId)
    .order("joined_at", { ascending: true });

  return NextResponse.json({ match, members: members ?? [] }, {
    headers: { "Cache-Control": "no-store, no-cache, must-revalidate", "Pragma": "no-cache" },
  });
}
