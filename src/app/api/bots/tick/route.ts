import { NextResponse } from "next/server";
import { cronAuthError } from "@/server/apiServer";
import { runBotTick } from "@/server/botTick";
import { getAdminClient } from "@/server/supabaseAdmin";

// Every database read here is fresh: Next would otherwise keep a fetch whose URL repeats.
export const fetchCache = "force-no-store";

/**
 * Runs the bots (src/server/botTick), with the cron secret. The bots normally run
 * from GitHub Actions (scripts/bots/tick.ts), not here: on the site their CPU time
 * counts against the host's allowance. This route stays for a manual pass.
 * ?schedule=1 also plays the day's scheduled games.
 */
export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

/** One pass a minute per server instance is plenty. */
const MIN_GAP_MS = 60_000;
let last = 0;
let running: Promise<string[]> | null = null;

export async function GET(request: Request) {
  const denied = cronAuthError(request);
  if (denied) return denied;
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Not set up." }, { status: 503 });
  // ?schedule=1 plays the day's scheduled games. It's never throttled.
  const schedule = new URL(request.url).searchParams.get("schedule") === "1";
  if (running) return NextResponse.json({ ok: true, skipped: "already running" });
  if (!schedule && Date.now() - last < MIN_GAP_MS) return NextResponse.json({ ok: true, skipped: "ran recently" });
  last = Date.now();
  running = runBotTick(db, Date.now(), { schedule });
  try {
    return NextResponse.json({ ok: true, log: await running });
  } catch (e) {
    console.error("[bots] tick failed:", e);
    return NextResponse.json({ error: "Tick failed." }, { status: 500 });
  } finally {
    running = null;
  }
}

export const POST = GET;
