import { NextResponse } from "next/server";
import { HttpError, requireAdmin } from "@/server/apiServer";
import { adminAnalytics } from "@/server/adminAnalytics";
import { getAdminClient } from "@/server/supabaseAdmin";
import { currentDay } from "@/domain/progression/missions";
import { dayRange } from "@/domain/site/analyticsReport";

// Every database read here is fresh: Next would otherwise keep a fetch whose URL repeats.
export const fetchCache = "force-no-store";

export const dynamic = "force-dynamic";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * GET ?days=14&day=YYYY-MM-DD: the analytics report for /admin/analytics,
 * the last `days` Eastern days (up to 90), with hours for `day` (default today).
 * Admins only.
 */
export async function GET(request: Request) {
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Not configured." }, { status: 503 });
  try {
    await requireAdmin(db, request);
    const params = new URL(request.url).searchParams;
    const count = Math.min(Math.max(Number(params.get("days")) || 14, 1), 90);
    const today = currentDay();
    const day = params.get("day") ?? today;
    if (!DAY.test(day) || !dayRange(today, count).includes(day)) throw new HttpError(400, "Pick a day in the range.");
    return NextResponse.json(await adminAnalytics(db, today, count, day));
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[admin/analytics] unexpected error:", err);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
