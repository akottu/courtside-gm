import { NextResponse } from "next/server";
import { cronAuthError } from "@/server/apiServer";
import { unsubscribeHeaders } from "@/server/unsubscribe";
import { Resend } from "resend";
import { createServiceClient } from "@/server/supabaseServer";
import { streakReminderEmail } from "@/server/emailTemplates";

// Every database read here is fresh: Next would otherwise keep a fetch whose URL repeats.
export const fetchCache = "force-no-store";

export const runtime = "nodejs";

/**
 * Evening cron (8pm EST / 01:00 UTC+1) — sends streak-at-risk emails
 * to users who have an active streak but haven't played today.
 */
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

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://courtsidegm.com";

  // Find users with an active streak (played yesterday) who haven't played today
  // Today in Eastern time
  const now = new Date();
  const eastern = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" }));
  const yesterday = new Date(eastern);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, "0")}-${String(yesterday.getDate()).padStart(2, "0")}`;

  // Get users who:
  // 1. Have a streak >= 2 (worth reminding about)
  // 2. Last played yesterday (not today — haven't played today yet)
  const { data: atRiskUsers } = await supabase
    .from("profiles")
    .select("id, display_name, streak_count, streak_last_date")
    .gte("streak_count", 2)
    .eq("streak_last_date", yesterdayStr);

  if (!atRiskUsers || atRiskUsers.length === 0) {
    return NextResponse.json({ sent: 0, message: "No at-risk streaks." });
  }

  // Get their emails from notifiable_users (opted-in only)
  const { data: notifiable } = await supabase.from("notifiable_users").select("id, email");
  const emailMap = new Map((notifiable ?? []).map((u) => [u.id as string, u.email as string]));

  const resend = new Resend(resendKey);
  const fromAddress = process.env.RESEND_FROM ?? "Courtside GM <updates@courtsidegm.com>";

  let sent = 0;
  const errors: string[] = [];

  for (const user of atRiskUsers) {
    const email = emailMap.get(user.id as string);
    if (!email) continue;

    const streak = Number(user.streak_count);
    const { subject, html } = streakReminderEmail({
      displayName: user.display_name as string,
      streak,
      siteUrl,
      userId: user.id as string,
    });

    try {
      const { error: sendError } = await resend.emails.send({
        from: fromAddress,
        to: email,
        subject,
        html,
        headers: unsubscribeHeaders(siteUrl, user.id as string),
      });

      if (sendError) {
        errors.push(`${email}: ${sendError.message}`);
      } else {
        sent++;
      }
    } catch (err) {
      errors.push(`${email}: ${err instanceof Error ? err.message : "unknown"}`);
    }
    await new Promise((r) => setTimeout(r, 500));
  }

  return NextResponse.json({
    sent,
    atRisk: atRiskUsers.length,
    errors: errors.length > 0 ? errors : undefined,
  });
}
