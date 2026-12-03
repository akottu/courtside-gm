import { NextResponse } from "next/server";
import { authedUser, HttpError } from "@/server/apiServer";
import { buildFunnelReport, type FunnelRow } from "@/domain/site/funnelReport";
import { getAdminClient } from "@/server/supabaseAdmin";
import { pollFor } from "@/domain/progression/dailyPoll";

// Every database read here is fresh: Next would otherwise keep a fetch whose URL repeats.
export const fetchCache = "force-no-store";

export const dynamic = "force-dynamic";

/** The funnel report for /admin/funnel. Only for accounts in the admins table. */
export async function GET(request: Request) {
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Not configured." }, { status: 500 });
  try {
    const user = await authedUser(db, request);
    const { data: admin } = await db.from("admins").select("user_id").eq("user_id", user.id).maybeSingle();
    if (!admin) return NextResponse.json({ error: "Not an admin." }, { status: 403 });
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    return NextResponse.json({ error: (e as Error).message }, { status });
  }

  const days = Math.min(Math.max(Number(new URL(request.url).searchParams.get("days")) || 14, 1), 90);
  // Everything since well before the window, so first visits and later returns are known.
  const since = new Date(Date.now() - (days + 30) * 86_400_000).toISOString();
  const rows: FunnelRow[] = [];
  for (let from = 0; from < 200_000; from += 1000) {
    const { data, error } = await db
      .from("funnel_events")
      .select("at, vid, event, props, device")
      .gte("at", since)
      .order("at", { ascending: true })
      .range(from, from + 999);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    rows.push(...((data ?? []) as FunnelRow[]));
    if (!data || data.length < 1000) break;
  }
  // Daily poll results, people only (bots never write votes).
  const pollSince = new Date(Date.now() - days * 86_400_000).toLocaleDateString("en-CA", {
    timeZone: "America/New_York",
  });
  const { data: votes } = await db.from("poll_votes").select("poll, choice").gte("poll", pollSince).limit(100000);
  const byPoll = new Map<string, [number, number]>();
  for (const v of votes ?? []) {
    const c = byPoll.get(v.poll as string) ?? [0, 0];
    c[v.choice === 1 ? 1 : 0]++;
    byPoll.set(v.poll as string, c);
  }
  const polls = Array.from(byPoll.entries())
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([day, people]) => ({ day, options: pollFor(day).options, people }));
  return NextResponse.json({ ...buildFunnelReport(rows, days), polls });
}
