import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";

const CREATOR_ID = "2cf5de8c-443a-4074-9270-f2be934cd6a4";

/**
 * GET /api/notifications/test — sends a test notification to The Creator.
 * Remove this route after confirming notifications work.
 */
export async function GET() {
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Not configured" }, { status: 503 });

  const { error } = await db.from("in_app_notifications").insert({
    user_id: CREATOR_ID,
    type: "challenge_available",
    title: "Notifications are live!",
    body: "This is a test — the bell works.",
    link: "/",
  });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, sent_to: CREATOR_ID });
}
