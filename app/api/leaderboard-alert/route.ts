import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { sendEmailToUser } from "@/lib/sendEmail";
import { challengeLeaderboardEmail } from "@/lib/emailTemplates";
import { currentChallenge } from "@/lib/challenge";

export const runtime = "nodejs";

/**
 * Called after a game save to check if any player dropped in rankings.
 * POST { userId: string } — the user who just played (they may have displaced someone).
 */
export async function POST(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return NextResponse.json({ ok: false }, { status: 500 });

  let body: { userId: string } | undefined;
  try {
    body = (await request.json()) as { userId: string };
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const userId = body?.userId;
  if (!userId) return NextResponse.json({ ok: false }, { status: 400 });

  const supabase = createClient(url, serviceKey);
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://courtsidegm.com";

  // --- CPU Leaderboard ---
  // Get current top 5 + anyone who was previously top 5
  const { data: lbRows } = await supabase.rpc("get_leaderboard", { p_min_games: 5, p_limit: 10 });
  if (lbRows) {
    const currentTop5 = (lbRows as { user_id: string }[]).slice(0, 5);
    // CPU leaderboard alerts would need a previous-rank cache table.
    // For now, challenge leaderboard alerts are more actionable.
    void currentTop5;
  }

  // --- Weekly Challenge Leaderboard ---
  const challenge = currentChallenge();
  const { data: standings } = await supabase.rpc("get_challenge_leaderboard", { p_week: challenge.week });

  if (standings && (standings as unknown[]).length > 0) {
    const rows = standings as { user_id: string }[];
    const currentRanks = new Map(rows.map((r, i) => [r.user_id, i + 1]));

    // If the user who just played entered the top 5, notify anyone they displaced
    const userRank = currentRanks.get(userId);
    if (userRank && userRank <= 5) {
      // Notify users at rank 4-6 that their position may have changed
      rows.forEach((row, i) => {
        const rank = i + 1;
        if (row.user_id === userId) return;
        if (rank >= 4 && rank <= 6) {
          void sendEmailToUser(row.user_id, ({ displayName }) =>
            challengeLeaderboardEmail({
              displayName,
              challengeName: challenge.categoryName,
              previousRank: rank - 1,
              currentRank: rank > 5 ? null : rank,
              siteUrl,
            }),
          ).catch(() => {});
        }
      });
    }
  }

  return NextResponse.json({ ok: true });
}
