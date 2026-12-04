import { NextResponse } from "next/server";
import { cronAuthError } from "@/server/apiServer";
import { unsubscribeHeaders } from "@/server/unsubscribe";
import { Resend } from "resend";
import { createServiceClient } from "@/server/supabaseServer";
import { notifyMany } from "@/server/notify";
import { dailyThemeEmail } from "@/server/emailTemplates";
import { currentChallenge, timeLeft } from "@/domain/progression/weeklyChallenge";

// Every database read here is fresh: Next would otherwise keep a fetch whose URL repeats.
export const fetchCache = "force-no-store";

// Must run on Node, not Edge — uses Resend SDK + Supabase service role.
export const runtime = "nodejs";

// Vercel Cron sends a GET request. Protect it with CRON_SECRET so
// random visitors can't trigger a mass-email.
export async function GET(request: Request) {
  const denied = cronAuthError(request);
  if (denied) return denied;

  const resendKey = process.env.RESEND_API_KEY;
  if (!resendKey) {
    return NextResponse.json({ error: "RESEND_API_KEY not set" }, { status: 500 });
  }

  const supabase = createServiceClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 500 });
  }

  // --- Gather today's content ---

  // Daily theme: import dynamically so the server-side build doesn't pull
  // client-side player data into the main bundle.
  const { dailyTheme } = await import("@/domain/progression/dailyThemes");
  const daily = dailyTheme();

  const challenge = currentChallenge();
  const remaining = timeLeft(challenge.endsAt);
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://courtsidegm.com";

  // --- Fetch opted-in users ---

  // Only email users who have been active in the last 7 days
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const { data: activeUserIds } = await supabase.from("games").select("user_id").gte("played_at", sevenDaysAgo);
  const activeIds = new Set((activeUserIds ?? []).map((r) => r.user_id as string));

  // Also include users who signed up in the last 3 days (they might not have played yet)
  const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();
  const { data: newUsers } = await supabase.from("profiles").select("id").gte("created_at", threeDaysAgo);
  for (const u of newUsers ?? []) activeIds.add(u.id as string);

  const { data: allUsers, error: fetchError } = await supabase
    .from("notifiable_users")
    .select("id, display_name, email");

  const users = (allUsers ?? []).filter((u) => activeIds.has(u.id as string));

  if (fetchError) {
    return NextResponse.json({ error: fetchError.message }, { status: 500 });
  }

  // --- In-app notifications for all active users (email on or off) ---
  const allActiveIds: string[] = [];
  activeIds.forEach((id) => allActiveIds.push(id));
  notifyMany(
    allActiveIds,
    "challenge_available",
    `Today's Daily Draft: ${daily.theme.emoji} ${daily.theme.name}`,
    daily.theme.description,
    "/",
  );

  if (!users || users.length === 0) {
    return NextResponse.json({ sent: 0, message: "No opted-in users." });
  }

  // --- Fetch challenge standings for rank info ---

  const { data: standings } = await supabase.rpc("get_challenge_leaderboard", {
    p_week: challenge.week,
  });
  const rankByUser = new Map<string, number>();
  if (standings) {
    (standings as { user_id: string }[]).forEach((row, i) => {
      rankByUser.set(row.user_id, i + 1);
    });
  }

  // --- Send emails ---

  const resend = new Resend(resendKey);
  const fromAddress = process.env.RESEND_FROM ?? "Courtside GM <updates@courtsidegm.com>";

  let sent = 0;
  const errors: string[] = [];

  for (const user of users) {
    const { subject, html } = dailyThemeEmail({
      displayName: user.display_name as string,
      themeName: daily.theme.name,
      themeEmoji: daily.theme.emoji,
      themeDescription: daily.theme.description,
      challengeName: challenge.categoryName,
      challengeTimeLeft: remaining,
      challengeRank: rankByUser.get(user.id as string) ?? null,
      siteUrl,
      userId: user.id as string,
    });

    try {
      const { error: sendError } = await resend.emails.send({
        from: fromAddress,
        to: user.email as string,
        subject,
        html,
        headers: unsubscribeHeaders(siteUrl, user.id as string),
      });

      if (sendError) {
        errors.push(`${user.email}: ${sendError.message}`);
      } else {
        sent++;
      }
    } catch (err) {
      errors.push(`${user.email}: ${err instanceof Error ? err.message : "unknown"}`);
    }
    // Throttle to avoid Resend rate limits (~2 emails/sec)
    await new Promise((r) => setTimeout(r, 500));
  }

  return NextResponse.json({
    sent,
    total: users.length,
    errors: errors.length > 0 ? errors : undefined,
    theme: daily.theme.name,
    challenge: challenge.categoryName,
  });
}
