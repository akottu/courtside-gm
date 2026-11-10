import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

/**
 * One-click unsubscribe: GET /api/unsubscribe?uid=<userId>
 *
 * Sets email_daily=false on the user's profile. No auth needed —
 * the uid in the email is enough (CAN-SPAM requires one-click).
 * Returns a simple HTML confirmation page.
 */
export async function GET(req: NextRequest) {
  const uid = req.nextUrl.searchParams.get("uid");

  if (!uid || !supabaseUrl || !supabaseServiceKey) {
    return new NextResponse("Missing parameters", { status: 400 });
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  const { error } = await supabase
    .from("profiles")
    .update({ email_daily: false })
    .eq("id", uid);

  if (error) {
    return new NextResponse("Something went wrong. Try turning off emails from your profile page.", { status: 500 });
  }

  // Return a simple branded confirmation page
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Unsubscribed — Courtside GM</title>
  <style>
    body { margin:0; padding:0; background:#0a0a0a; color:#fff; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif; display:flex; align-items:center; justify-content:center; min-height:100vh; }
    .card { text-align:center; max-width:400px; padding:40px 24px; }
    h1 { font-size:24px; font-weight:800; color:#f59e0b; margin:0 0 16px; }
    p { font-size:15px; color:#a3a3a3; line-height:1.6; margin:0 0 24px; }
    a { color:#f59e0b; text-decoration:none; font-weight:600; }
    a:hover { text-decoration:underline; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Courtside GM</h1>
    <p>You've been unsubscribed from email notifications. You won't receive any more emails from us.</p>
    <p>Changed your mind? You can turn emails back on from <a href="${process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.courtsidegm.com"}/profile">your profile</a>.</p>
  </div>
</body>
</html>`;

  return new NextResponse(html, {
    headers: { "Content-Type": "text/html" },
  });
}
