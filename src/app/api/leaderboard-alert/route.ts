import { NextResponse } from "next/server";
import { authedUser, HttpError } from "@/server/apiServer";
import { getAdminClient } from "@/server/supabaseAdmin";
import { sendEmailToUser } from "@/server/sendEmail";
import { challengeLeaderboardEmail } from "@/server/emailTemplates";
import { currentChallenge } from "@/domain/progression/weeklyChallenge";
import { currentDay } from "@/domain/progression/missions";

// Every database read here is fresh: Next would otherwise keep a fetch whose URL repeats.
export const fetchCache = "force-no-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Called after a signed-in player saves a game. If that game put them in the
 * weekly challenge's top 5, email the players at ranks 4-6 that their spot
 * may have changed. Each player gets at most one of these emails per day
 * (Eastern), tracked in the email_sends table.
 */
export async function POST(request: Request) {
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Not configured." }, { status: 503 });

  let userId: string;
  try {
    userId = (await authedUser(db, request)).id;
  } catch (e) {
    if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://courtsidegm.com";
  const challenge = currentChallenge();
  const { data: standings } = await db.rpc("get_challenge_leaderboard", { p_week: challenge.week });
  const rows = (standings as { user_id: string }[] | null) ?? [];
  const userRank = rows.findIndex((r) => r.user_id === userId) + 1;
  if (userRank < 1 || userRank > 5) return NextResponse.json({ ok: true, sent: 0 });

  const day = currentDay();
  let sent = 0;
  for (let i = 0; i < Math.min(rows.length, 6); i++) {
    const row = rows[i];
    const rank = i + 1;
    if (rank < 4 || row.user_id === userId) continue;

    // Claim today's alert for this player; a duplicate key means they already got one.
    const { error } = await db.from("email_sends").insert({ user_id: row.user_id, kind: "leaderboard_alert", day });
    if (error) continue;

    const ok = await sendEmailToUser(row.user_id, ({ displayName, userId: recipient }) =>
      challengeLeaderboardEmail({
        displayName,
        challengeName: challenge.categoryName,
        previousRank: rank - 1,
        currentRank: rank > 5 ? null : rank,
        siteUrl,
        userId: recipient,
      }),
    );
    if (ok) sent++;
  }

  return NextResponse.json({ ok: true, sent });
}
