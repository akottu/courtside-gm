import { NextResponse } from "next/server";
import { cronAuthError } from "@/server/apiServer";
import { getAdminClient } from "@/server/supabaseAdmin";
import { regenerateTitle, takenTitles, type TitleOutcome } from "@/server/gmTitles";

// Every database read here is fresh: Next would otherwise keep a fetch whose URL repeats.
export const fetchCache = "force-no-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Look back this far for players whose newest game is after their last title update. */
const LOOKBACK_DAYS = 7;
/** Stop starting new players with this much of maxDuration left. */
const TIME_BUDGET_MS = 270_000;

/**
 * Nightly GM titles, once a day at midnight Eastern.
 *
 * vercel.json schedules this at 04:00 and 05:00 UTC because Vercel Cron runs
 * in UTC and midnight Eastern is 04:00 UTC in summer (EDT) and 05:00 UTC in
 * winter (EST). Only the run that lands in the midnight Eastern hour does any
 * work, so titles change at most once a day.
 */
export async function GET(request: Request) {
  const denied = cronAuthError(request);
  if (denied) return denied;

  const easternHour = Number(
    new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hourCycle: "h23" }).format(
      new Date(),
    ),
  );
  if (easternHour !== 0) return NextResponse.json({ skipped: "not midnight Eastern", easternHour });

  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Supabase not configured" }, { status: 500 });
  if (!process.env.ANTHROPIC_API_KEY) return NextResponse.json({ error: "ANTHROPIC_API_KEY not set" }, { status: 500 });

  const started = Date.now();
  const since = new Date(started - LOOKBACK_DAYS * 86_400_000).toISOString();

  // Each player's newest game in the lookback window.
  const lastPlayed = new Map<string, string>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from("games")
      .select("user_id, played_at")
      .gte("played_at", since)
      .order("played_at", { ascending: true })
      .range(from, from + 999);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    for (const g of data ?? []) lastPlayed.set(g.user_id as string, g.played_at as string);
    if (!data || data.length < 1000) break;
  }

  // Candidates: played since their title was last updated (or never had one).
  const candidates: string[] = [];
  const ids = Array.from(lastPlayed.keys());
  for (let i = 0; i < ids.length; i += 200) {
    const { data } = await db
      .from("profiles")
      .select("id, gm_title_updated_at")
      .in("id", ids.slice(i, i + 200));
    for (const p of data ?? []) {
      const updated = p.gm_title_updated_at as string | null;
      if (!updated || lastPlayed.get(p.id as string)! > updated) candidates.push(p.id as string);
    }
  }

  const taken = await takenTitles(db);
  const counts: Record<TitleOutcome | "deferred", number> = {
    updated: 0,
    unchanged: 0,
    no_games: 0,
    failed: 0,
    skipped: 0,
    deferred: 0,
  };
  for (const userId of candidates) {
    if (Date.now() - started > TIME_BUDGET_MS) {
      // Still candidates tomorrow night, since their games stay newer than their title.
      counts.deferred =
        candidates.length - (counts.updated + counts.unchanged + counts.no_games + counts.failed + counts.skipped);
      break;
    }
    try {
      counts[await regenerateTitle(db, userId, taken)]++;
    } catch (err) {
      console.warn(`[gm-titles] ${userId}:`, err instanceof Error ? err.message : err);
      counts.failed++;
    }
  }

  return NextResponse.json({ candidates: candidates.length, ...counts });
}
