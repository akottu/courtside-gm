import { NextResponse } from "next/server";
import { getAdminClient } from "@/server/supabaseAdmin";

// Every database read here is fresh: Next would otherwise keep a fetch whose URL repeats.
export const fetchCache = "force-no-store";

/**
 * Funnel events from src/data/track. Anonymous: a random browser id, the event,
 * the page and a few small properties. Written with the service role into
 * funnel_events, which nobody can read or write from the browser.
 */
const EVENTS = new Set([
  "visit",
  "came_back",
  "draft_started",
  "draft_finished",
  "shared",
  "share_opened",
  "first_draft_shown",
]);

export async function POST(request: Request) {
  const raw = await request.text();
  if (raw.length > 2000) return new NextResponse(null, { status: 413 });
  let body: { vid?: unknown; event?: unknown; path?: unknown; props?: unknown };
  try {
    body = JSON.parse(raw);
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  const { vid, event, path, props } = body;
  if (typeof vid !== "string" || !/^[\w-]{8,64}$/.test(vid)) return new NextResponse(null, { status: 400 });
  if (typeof event !== "string" || !EVENTS.has(event)) return new NextResponse(null, { status: 400 });
  const ua = request.headers.get("user-agent") ?? "";
  if (/bot|crawl|spider|slurp|headless/i.test(ua)) return new NextResponse(null, { status: 204 });

  // Only flat, small values are kept.
  const clean: Record<string, string | number | boolean | null> = {};
  if (props && typeof props === "object") {
    for (const [k, v] of Object.entries(props as Record<string, unknown>).slice(0, 12)) {
      if (!/^[a-z_]{1,32}$/.test(k)) continue;
      if (typeof v === "string") clean[k] = v.slice(0, 80);
      else if (typeof v === "number" && Number.isFinite(v)) clean[k] = v;
      else if (typeof v === "boolean" || v === null) clean[k] = v;
    }
  }

  const db = getAdminClient();
  if (!db) return new NextResponse(null, { status: 204 });
  const { error } = await db.from("funnel_events").insert({
    vid,
    event,
    path: typeof path === "string" ? path.slice(0, 120) : null,
    props: clean,
    device: /mobile|iphone|android/i.test(ua) ? "phone" : "desktop",
  });
  if (error) console.error("[track]", error.message);
  return new NextResponse(null, { status: 204 });
}
