import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { HttpError } from "@/server/apiServer";
import { getAdminClient } from "@/server/supabaseAdmin";
import { checkRejoinCode, rejoinCode } from "@/server/guestCode";
import { isUuid } from "@/domain/ids";

// Every database read here is fresh: Next would otherwise keep a fetch whose URL repeats.
export const fetchCache = "force-no-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Guest join for group games. No auth required — creates a temporary
 * guest identity and adds them to the lobby.
 *
 * POST { matchId: string, guestName: string, rejoinCode?: string }
 * Returns { guestId, guestToken, name, rejoinCode }
 *
 * Rejoining (another device, cleared storage) needs the guest's name AND
 * their rejoin code (src/server/guestCode.ts), so nobody else in the lobby can take
 * a guest over just by typing their name.
 *
 * The guestId is a "guest-<uuid>" string stored in group_members.user_id.
 * The guestToken is a simple secret the guest uses for subsequent requests
 * (bidding, placing, etc.) since they have no Supabase JWT.
 */
export async function POST(request: Request) {
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Not available." }, { status: 503 });

  try {
    const body = (await request.json().catch(() => null)) as {
      matchId?: unknown;
      guestName?: unknown;
      rejoinCode?: unknown;
    } | null;
    if (!body?.matchId || !body?.guestName) throw new HttpError(400, "Match ID and name are required.");
    if (typeof body.guestName !== "string") throw new HttpError(400, "Your name must be text.");

    const name = body.guestName.trim().slice(0, 20);
    if (name.length < 2) throw new HttpError(400, "Name must be at least 2 characters.");

    // Load the match (an id that can't be one is simply not found).
    if (!isUuid(body.matchId)) throw new HttpError(404, "Match not found.");
    const { data: match, error: matchErr } = await db
      .from("group_matches")
      .select("id, status, size")
      .eq("id", body.matchId)
      .maybeSingle();
    if (matchErr) throw new HttpError(500, matchErr.message);
    if (!match) throw new HttpError(404, "Match not found.");

    // ── Rejoin: name + rejoin code ──────────────────────────────
    // A name can have several tokens (a guest left and another took the name):
    // the one that counts is the guest still seated under it.
    const { data: tokens, error: tokensErr } = await db
      .from("guest_tokens")
      .select("guest_id, token, name")
      .eq("match_id", match.id)
      .eq("name", name);
    if (tokensErr) throw new HttpError(500, tokensErr.message);
    const { data: seated, error: seatedErr } = await db
      .from("group_members")
      .select("user_id")
      .eq("match_id", match.id)
      .in(
        "user_id",
        (tokens ?? []).map((t) => t.guest_id as string),
      );
    if (seatedErr) throw new HttpError(500, seatedErr.message);
    const existingToken = (tokens ?? []).find((t) => (seated ?? []).some((m) => m.user_id === t.guest_id));

    if (existingToken) {
      const entered = typeof body.rejoinCode === "string" ? body.rejoinCode : "";
      if (!entered) {
        return NextResponse.json(
          {
            error: "That name is taken in this game. Enter your rejoin code, or pick another name.",
            needsCode: true,
          },
          { status: 409 },
        );
      }
      if (!checkRejoinCode(existingToken.guest_id, entered)) {
        return NextResponse.json({ error: "That rejoin code doesn't match.", needsCode: true }, { status: 403 });
      }
      return NextResponse.json({
        rejoinCode: rejoinCode(existingToken.guest_id),
        guestId: existingToken.guest_id,
        guestToken: existingToken.token,
        name: existingToken.name,
        rejoined: true,
      });
    }

    // ── New guest join ──────────────────────────────────────────
    if (match.status !== "waiting") throw new HttpError(400, "This draft has already started.");

    // Check capacity
    const { data: members } = await db.from("group_members").select("user_id").eq("match_id", match.id);
    if ((members?.length ?? 0) >= match.size) throw new HttpError(400, "This match is full.");

    // Create guest identity
    const guestId = `guest-${randomUUID()}`;
    const guestToken = randomUUID();

    // Store guest token for auth on subsequent requests
    const { error: tokenErr } = await db
      .from("guest_tokens")
      .insert({ guest_id: guestId, token: guestToken, match_id: match.id, name });
    // Without a stored token the guest could never act, so fail the join.
    if (tokenErr) throw new HttpError(500, "Couldn't create your guest session. Try again.");

    // Join the lobby
    const { error: joinErr } = await db.from("group_members").insert({ match_id: match.id, user_id: guestId, name });
    if (joinErr) throw new HttpError(500, joinErr.message);

    // Touch last_move_at so the host's realtime subscription refreshes
    await db.from("group_matches").update({ last_move_at: new Date().toISOString() }).eq("id", match.id);

    return NextResponse.json({ guestId, guestToken, name, rejoinCode: rejoinCode(guestId) });
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[group/guest] error:", err);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
