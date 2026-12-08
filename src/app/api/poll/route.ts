import { NextResponse } from "next/server";
import { pollDay, pollFor, shownCounts } from "@/domain/progression/dailyPoll";
import { getAdminClient } from "@/server/supabaseAdmin";
import { grant } from "@/server/coinLedger";
import { COINS } from "@/domain/progression/coins";

// Every database read here is fresh: Next would otherwise keep a fetch whose URL repeats.
export const fetchCache = "force-no-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VID = /^[\w-]{8,64}$/;

/** Who's voting: the signed-in account if there's a valid token, else this browser. */
async function voterOf(
  db: NonNullable<ReturnType<typeof getAdminClient>>,
  request: Request,
  vid: unknown,
): Promise<{ voter: string; userId: string | null } | null> {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (token) {
    const { data } = await db.auth.getUser(token);
    if (data.user) return { voter: data.user.id, userId: data.user.id };
  }
  if (typeof vid === "string" && VID.test(vid)) return { voter: `v:${vid}`, userId: null };
  return null;
}

async function results(db: NonNullable<ReturnType<typeof getAdminClient>>, day: string, voter: string | null) {
  const { data } = await db.from("poll_votes").select("voter, choice").eq("poll", day).limit(100000);
  const people: [number, number] = [0, 0];
  let mine: 0 | 1 | null = null;
  for (const r of data ?? []) {
    const c = r.choice === 1 ? 1 : 0;
    people[c]++;
    if (voter && r.voter === voter) mine = c;
  }
  return { poll: pollFor(day), counts: shownCounts(day, people), mine };
}

/** Today's poll, its counts (people plus the bots' even split) and your vote. GET ?vid=<browser id> */
export async function GET(request: Request) {
  const day = pollDay();
  const db = getAdminClient();
  if (!db) return NextResponse.json({ poll: pollFor(day), counts: shownCounts(day, [0, 0]), mine: null });
  const who = await voterOf(db, request, new URL(request.url).searchParams.get("vid"));
  return NextResponse.json(await results(db, day, who?.voter ?? null));
}

/**
 * Vote on today's poll. POST { choice: 0 | 1, vid } — one vote per person, and it can't be changed.
 * A signed-in voter gets COINS.POLL_VOTE, once a day (the coin ledger keys it by day); `coins` says
 * how many were credited now (0 for a visitor, or the second time).
 */
export async function POST(request: Request) {
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Not configured." }, { status: 503 });
  const body = (await request.json().catch(() => null)) as { choice?: unknown; vid?: unknown } | null;
  if (!body || (body.choice !== 0 && body.choice !== 1)) {
    return NextResponse.json({ error: "Pick one of the two." }, { status: 400 });
  }
  if (/bot|crawl|spider|headless/i.test(request.headers.get("user-agent") ?? "")) {
    return new NextResponse(null, { status: 204 });
  }
  const who = await voterOf(db, request, body.vid);
  if (!who) return NextResponse.json({ error: "Couldn't tell who's voting." }, { status: 400 });
  const day = pollDay();
  // A vote is final: a second one from the same person is ignored.
  const { error } = await db
    .from("poll_votes")
    .upsert(
      { poll: day, voter: who.voter, user_id: who.userId, choice: body.choice, at: new Date().toISOString() },
      { onConflict: "poll,voter", ignoreDuplicates: true },
    );
  if (error) return NextResponse.json({ error: "Couldn't save your vote." }, { status: 500 });
  let coins = 0;
  if (who.userId) {
    try {
      coins = await grant(db, who.userId, "poll", day, COINS.POLL_VOTE);
    } catch {
      // The vote stands; the coins are retried the next time they vote (the ledger pays each day once).
    }
  }
  return NextResponse.json({ ...(await results(db, day, who.voter)), coins });
}
