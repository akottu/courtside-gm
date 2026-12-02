import { NextResponse } from "next/server";
import { HttpError, requireAdmin } from "@/server/apiServer";
import { getAdminClient } from "@/server/supabaseAdmin";
import { regenerateTitle, takenTitles, type TitleOutcome } from "@/server/gmTitles";

// Every database read here is fresh: Next would otherwise keep a fetch whose URL repeats.
export const fetchCache = "force-no-store";

export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * Admin only: force-regenerate GM titles for every player.
 * POST /api/admin/regen-titles  (Authorization: Bearer <admin's access token>)
 * Body: { onlyMissing?: boolean }  — true: only players with no title yet.
 *
 * Normal title updates happen nightly in /api/cron/gm-titles.
 */
export async function POST(request: Request) {
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Not configured." }, { status: 500 });
  // The caller first: only an admin may learn how the server is configured.
  try {
    await requireAdmin(db, request);
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    return NextResponse.json({ error: (e as Error).message }, { status });
  }
  if (!process.env.ANTHROPIC_API_KEY) return NextResponse.json({ error: "ANTHROPIC_API_KEY not set" }, { status: 500 });

  const body = (await request.json().catch(() => ({}))) as { onlyMissing?: boolean };
  const onlyMissing = body.onlyMissing === true;

  const taken = await takenTitles(db);
  const counts: Record<TitleOutcome, number> = { updated: 0, unchanged: 0, no_games: 0, failed: 0, skipped: 0 };
  for (let from = 0; ; from += 1000) {
    const { data: users, error } = await db
      .from("profiles")
      .select("id, gm_title")
      .order("created_at", { ascending: true })
      .range(from, from + 999);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    for (const user of users ?? []) {
      if (onlyMissing && user.gm_title) continue;
      counts[await regenerateTitle(db, user.id as string, taken, { force: true })]++;
    }
    if (!users || users.length < 1000) break;
  }

  return NextResponse.json(counts);
}
