import { NextResponse } from "next/server";
import { runBotTick } from "@/server/botTick";
import { getAdminClient } from "@/server/supabaseAdmin";

// Every database read here is fresh: Next would otherwise keep a fetch whose URL repeats.
export const fetchCache = "force-no-store";

/**
 * Runs the bots (src/server/botTick). Anyone may call it: a pass only does what the
 * bots had planned for a moment that's already come, so calling it more
 * often can't make them do more, only sooner. Visitors' browsers ping it
 * (src/components/play/BotPulse), the database calls it every 10 minutes with
 * ?schedule=1 (which also plays the day's scheduled games), and a GitHub
 * Action is a backstop.
 */
export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

/** One pass a minute per server instance is plenty. */
const MIN_GAP_MS = 60_000;
let last = 0;
let running: Promise<string[]> | null = null;

export async function GET(request: Request) {
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Not set up." }, { status: 503 });
  // ?schedule=1 is the database's 10-minute call (db/schema/09-site.sql): only it plays the
  // day's scheduled games, so two passes never play the same one. It's never throttled.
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
