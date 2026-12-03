import { NextRequest, NextResponse } from "next/server";
import { getAdminClient } from "@/server/supabaseAdmin";
import { verifyUnsubscribe } from "@/server/unsubscribe";

// Every database read here is fresh: Next would otherwise keep a fetch whose URL repeats.
export const fetchCache = "force-no-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Email unsubscribe: /api/unsubscribe?uid=<userId>&sig=<signature>
 *
 * The signature (src/server/unsubscribe.ts) proves the link came from an email we
 * sent that user, so nobody can unsubscribe someone else.
 *
 * GET shows a confirmation page with a button, so link scanners and preview
 * bots that open the link don't unsubscribe anyone. POST unsubscribes; mail
 * apps' built-in "Unsubscribe" button (List-Unsubscribe-Post) uses it.
 */

function params(req: NextRequest): { uid: string; sig: string } | null {
  const uid = req.nextUrl.searchParams.get("uid");
  const sig = req.nextUrl.searchParams.get("sig");
  if (!uid || !sig || !verifyUnsubscribe(uid, sig)) return null;
  return { uid, sig };
}

function page(title: string, body: string, status = 200): NextResponse {
  const profileUrl = `${process.env.NEXT_PUBLIC_SITE_URL ?? "https://courtsidegm.com"}/profile`;
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="robots" content="noindex">
  <title>${title} — Courtside GM</title>
  <style>
    body { margin:0; padding:0; background:#0a0a0a; color:#fff; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif; display:flex; align-items:center; justify-content:center; min-height:100vh; }
    .card { text-align:center; max-width:400px; padding:40px 24px; }
    h1 { font-size:24px; font-weight:800; color:#f59e0b; margin:0 0 16px; }
    p { font-size:15px; color:#a3a3a3; line-height:1.6; margin:0 0 24px; }
    a { color:#f59e0b; text-decoration:none; font-weight:600; }
    a:hover { text-decoration:underline; }
    button { background:#f59e0b; color:#0a0a0a; border:0; border-radius:8px; padding:12px 24px; font-size:15px; font-weight:700; cursor:pointer; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Courtside GM</h1>
    ${body.replace("{profile}", `<a href="${profileUrl}">your profile</a>`)}
  </div>
</body>
</html>`;
  return new NextResponse(html, { status, headers: { "Content-Type": "text/html; charset=utf-8" } });
}

const INVALID = "<p>This unsubscribe link isn't valid. You can turn emails off from {profile}.</p>";

export async function GET(req: NextRequest) {
  const p = params(req);
  if (!p) return page("Unsubscribe", INVALID, 400);
  const action = `/api/unsubscribe?uid=${encodeURIComponent(p.uid)}&sig=${encodeURIComponent(p.sig)}`;
  return page(
    "Unsubscribe",
    `<p>Stop all emails from Courtside GM?</p>
    <form method="post" action="${action}"><button type="submit">Unsubscribe</button></form>`,
  );
}

export async function POST(req: NextRequest) {
  const p = params(req);
  if (!p) return page("Unsubscribe", INVALID, 400);
  const db = getAdminClient();
  if (!db) return page("Unsubscribe", "<p>Something went wrong. Try turning off emails from {profile}.</p>", 500);

  const { error } = await db.from("profiles").update({ email_notifications: false }).eq("id", p.uid);
  if (error) return page("Unsubscribe", "<p>Something went wrong. Try turning off emails from {profile}.</p>", 500);

  return page(
    "Unsubscribed",
    "<p>You've been unsubscribed. You won't receive any more emails from us.</p><p>Changed your mind? Turn emails back on from {profile}.</p>",
  );
}
