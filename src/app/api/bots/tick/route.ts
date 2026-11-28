import { NextResponse } from "next/server";
import { runBotTick } from "@/server/botTick";
import { getAdminClient } from "@/server/supabaseAdmin";

/**
 * Runs the bots (src/server/botTick). Anyone may call it: a pass only does what the
 * bots had planned for a moment that's already come, so calling it more
 * often can't make them do more, only sooner. Visitors' browsers ping it
 * (src/components/play/BotPulse), and a scheduled GitHub Action calls it too.
 */
export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

/** One pass a minute per server instance is plenty. */
const MIN_GAP_MS = 60_000;
let last = 0;
let running: Promise<string[]> | null = null;

export async function GET() {
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Not set up." }, { status: 503 });
  if (running) return NextResponse.json({ ok: true, skipped: "already running" });
  if (Date.now() - last < MIN_GAP_MS) return NextResponse.json({ ok: true, skipped: "ran recently" });
  last = Date.now();
  running = runBotTick(db);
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
