import { NextRequest, NextResponse } from "next/server";
import { getAdminClient } from "@/server/supabaseAdmin";
import { rejoinCode } from "@/server/guestCode";

// Every database read here is fresh: Next would otherwise keep a fetch whose URL repeats.
export const fetchCache = "force-no-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_CACHE = { "Cache-Control": "no-store, no-cache, must-revalidate", Pragma: "no-cache" };

/**
 * POST /api/group/state
 * Body: { matchId: string }
 * Headers: X-Guest-Id, X-Guest-Token
 *
 * Returns group match + members for a guest poller.
 * Uses POST to prevent any browser/CDN caching of the response.
 */
export async function POST(request: NextRequest) {
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Not available." }, { status: 503 });

  const body = (await request.json().catch(() => null)) as { matchId?: string } | null;
  const matchId = body?.matchId;
  if (!matchId) return NextResponse.json({ error: "Missing match id." }, { status: 400 });

  const guestId = request.headers.get("x-guest-id");
  const guestToken = request.headers.get("x-guest-token");
  const bearer = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");

  // Signed-in host who isn't seated: RLS hides an active draft from
  // non-members, so the host reads it through here instead.
  let hostId: string | null = null;
  if (!guestId && bearer) {
    const { data: auth } = await db.auth.getUser(bearer);
    if (!auth.user) return NextResponse.json({ error: "Your session expired. Sign in again." }, { status: 401 });
    hostId = auth.user.id;
  } else if (!guestId || !guestToken) {
    return NextResponse.json({ error: "Guest auth required." }, { status: 401 });
  } else {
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
  }

  // Fetch match
  const { data: match } = await db.from("group_matches").select("*").eq("id", matchId).single();

  if (!match) {
    return NextResponse.json({ error: "Match not found." }, { status: 404 });
  }
  if (hostId && match.host_id !== hostId) {
    return NextResponse.json({ error: "Only the host can view this draft." }, { status: 403 });
  }

  // Fetch members
  const { data: members, error: membersErr } = await db
    .from("group_members")
    .select("user_id, name, submitted, bid_turn, misses, cpu, place, rating_change, joined_at")
    .eq("match_id", matchId)
    .order("joined_at", { ascending: true });

  if (membersErr) {
    console.error("[group/state] members query error:", membersErr.message);
  }

  // Fetch the requesting user's own sealed list (if any)
  const listUserId = guestId ?? hostId;
  let myList = null;
  if (listUserId && match.format === "sealed") {
    const { data: listRow } = await db
      .from("group_lists")
      .select("list")
      .eq("match_id", matchId)
      .eq("user_id", listUserId)
      .maybeSingle();
    if (listRow) myList = listRow.list;
  }

  // Round by round: the guest's own bid on the player up and, in Tag Team, their teammates'.
  let roundBids: { user_id: string; passed: boolean; amount: number }[] = [];
  if (guestId && match.format !== "sealed" && match.state) {
    const { data: seats } = await db.from("group_members").select("user_id, team").eq("match_id", matchId);
    const myTeam = (seats ?? []).find((m) => m.user_id === guestId)?.team ?? null;
    const visible = (seats ?? [])
      .filter((m) => m.user_id === guestId || (myTeam !== null && m.team === myTeam))
      .map((m) => m.user_id as string);
    const { data: rows } = await db
      .from("group_round_bids")
      .select("user_id, passed, amount")
      .eq("match_id", matchId)
      .eq("turn", (match.state as { history: unknown[] }).history.length)
      .in("user_id", visible);
    roundBids = (rows ?? []) as typeof roundBids;
  }

  return NextResponse.json(
    { match, members: members ?? [], myList, roundBids, ...(guestId ? { rejoinCode: rejoinCode(guestId) } : {}) },
    {
      headers: NO_CACHE,
    },
  );
}
