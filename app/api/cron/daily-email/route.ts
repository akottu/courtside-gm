import { NextResponse } from "next/server";
import { Resend } from "resend";
import { createServiceClient } from "@/lib/supabaseServer";
import { dailyThemeEmail } from "@/lib/emailTemplates";
import { currentChallenge, timeLeft } from "@/lib/challenge";

// Must run on Node, not Edge — uses Resend SDK + Supabase service role.
export const runtime = "nodejs";

// Vercel Cron sends a GET request. Protect it with CRON_SECRET so
// random visitors can't trigger a mass-email.
export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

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
  const { dailyTheme } = await import("@/lib/dailyThemes");
  const daily = dailyTheme();

  const challenge = currentChallenge();
  const remaining = timeLeft(challenge.endsAt);
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://courtsidegm.com";

  // --- Fetch opted-in users ---

  const { data: users, error: fetchError } = await supabase
    .from("notifiable_users")
    .select("id, display_name, email");

  if (fetchError) {
    return NextResponse.json({ error: fetchError.message }, { status: 500 });
  }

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
    });

    try {
      const { error: sendError } = await resend.emails.send({
        from: fromAddress,
        to: user.email as string,
        subject,
        html,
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
