import { NextResponse } from "next/server";
import { HttpError, requireAdmin } from "@/server/apiServer";
import { adminActivity } from "@/server/adminActivity";
import { getAdminClient } from "@/server/supabaseAdmin";
import { currentDay } from "@/domain/progression/missions";
import { isModeFilter } from "@/domain/site/activityFeed";
import type { Audience } from "@/domain/site/analyticsReport";

// Every database read here is fresh: Next would otherwise keep a fetch whose URL repeats.
export const fetchCache = "force-no-store";

export const dynamic = "force-dynamic";

const AUDIENCES: Audience[] = ["people", "ai", "all"];

/**
 * GET ?who=all&mode=all&before=ISO: a page of every saved game, newest first,
 * for /admin/activity. Admins only.
 */
export async function GET(request: Request) {
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Not configured." }, { status: 503 });
  try {
    await requireAdmin(db, request);
    const params = new URL(request.url).searchParams;
    const who = (params.get("who") ?? "all") as Audience;
    const mode = params.get("mode") ?? "all";
    const before = params.get("before");
    if (!AUDIENCES.includes(who)) throw new HttpError(400, "Unknown audience.");
    if (!isModeFilter(mode)) throw new HttpError(400, "Unknown mode.");
    if (before !== null && Number.isNaN(Date.parse(before))) throw new HttpError(400, "Bad cursor.");
    return NextResponse.json(await adminActivity(db, who, mode, before, currentDay(), new Date()));
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[admin/activity] unexpected error:", err);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
