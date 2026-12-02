import { NextRequest, NextResponse } from "next/server";
import { getAdminClient } from "@/server/supabaseAdmin";
import type { GroupLine } from "@/domain/pvp/groupDraft";

// Every database read here is fresh: Next would otherwise keep a fetch whose URL repeats.
export const fetchCache = "force-no-store";

export const runtime = "nodejs";

/**
 * POST /api/group/host-view
 * Body: { matchId: string }
 * Auth: Bearer token (must be the host)
 *
 * Returns all submitted bids for the host's commissioner view.
 */
export async function POST(request: NextRequest) {
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Not available." }, { status: 503 });

  const bearer = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!bearer) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const { data: auth } = await db.auth.getUser(bearer);
  if (!auth.user) return NextResponse.json({ error: "Session expired." }, { status: 401 });
  const userId = auth.user.id;

  const body = (await request.json().catch(() => null)) as { matchId?: string } | null;
  if (!body?.matchId) return NextResponse.json({ error: "Missing match id." }, { status: 400 });

  // Verify this user is the host
  const { data: match } = await db
    .from("group_matches")
    .select("id, host_id, host_plays, status, state")
    .eq("id", body.matchId)
    .single();

  if (!match) return NextResponse.json({ error: "Match not found." }, { status: 404 });
  if (match.host_id !== userId) return NextResponse.json({ error: "Only the host can view bids." }, { status: 403 });
  // A host who is also playing must not see the other players' sealed bids.
  if (match.host_plays) {
    return NextResponse.json({ error: "Bids stay hidden while you're playing." }, { status: 403 });
  }
  if (match.status !== "active") return NextResponse.json({ error: "Match is not active." }, { status: 400 });

  // Fetch all submitted lists
  const { data: lists } = await db.from("group_lists").select("user_id, list").eq("match_id", body.matchId);

  // Fetch members to map user_id to name
  const { data: members } = await db
    .from("group_members")
    .select("user_id, name, submitted")
    .eq("match_id", body.matchId)
    .order("joined_at", { ascending: true });

  const bidsByPlayer: Record<number, { name: string; amount: number }[]> = {};

  for (const row of lists ?? []) {
    const member = (members ?? []).find((m) => m.user_id === row.user_id);
    const name = (member?.name as string) ?? "Unknown";
    for (const bid of (row.list as GroupLine[]) ?? []) {
      if (bid.passed) continue;
      if (!bidsByPlayer[bid.player_id]) bidsByPlayer[bid.player_id] = [];
      bidsByPlayer[bid.player_id].push({ name, amount: bid.amount });
    }
  }

  // Sort bids per player by amount desc
  for (const pid of Object.keys(bidsByPlayer)) {
    bidsByPlayer[Number(pid)].sort((a, b) => b.amount - a.amount);
  }

  return NextResponse.json({
    pool: (match.state as { pool: unknown[] })?.pool ?? [],
    bids: bidsByPlayer,
    submittedCount: (lists ?? []).length,
    totalMembers: (members ?? []).length,
  });
}
