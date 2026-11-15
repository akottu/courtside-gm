import { NextResponse } from "next/server";
import { authedUser, HttpError } from "@/lib/apiServer";
import { getAdminClient } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Body =
  | { op: "list"; limit?: number }
  | { op: "mark_read"; id?: string; all?: boolean }
  | { op: "send"; targetId: string; type: string; title: string; body?: string; link?: string };

export async function POST(request: Request) {
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Not configured." }, { status: 503 });

  try {
    const user = await authedUser(db, request);
    const body = (await request.json().catch(() => null)) as Body | null;
    if (!body || typeof body !== "object" || !("op" in body)) {
      throw new HttpError(400, "Bad request.");
    }

    switch (body.op) {
      case "list": {
        const limit = Math.min(body.limit ?? 20, 50);
        const { data, error } = await db
          .from("in_app_notifications")
          .select("id, type, title, body, link, read, created_at")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(limit);
        if (error) throw new HttpError(500, error.message);

        // Also get unread count
        const { count } = await db
          .from("in_app_notifications")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user.id)
          .eq("read", false);

        return NextResponse.json({ notifications: data ?? [], unread: count ?? 0 });
      }

      case "mark_read": {
        if (body.all) {
          await db
            .from("in_app_notifications")
            .update({ read: true })
            .eq("user_id", user.id)
            .eq("read", false);
        } else if (body.id) {
          await db
            .from("in_app_notifications")
            .update({ read: true })
            .eq("id", body.id)
            .eq("user_id", user.id);
        }
        return NextResponse.json({ ok: true });
      }

      case "send": {
        // Send a notification to another user (e.g. match invite)
        if (!body.targetId || !body.type || !body.title) {
          throw new HttpError(400, "Missing targetId, type, or title.");
        }
        // Verify target exists
        const { data: target } = await db
          .from("profiles")
          .select("id")
          .eq("id", body.targetId)
          .maybeSingle();
        if (!target) throw new HttpError(404, "Player not found.");

        const { error } = await db.from("in_app_notifications").insert({
          user_id: body.targetId,
          type: body.type,
          title: body.title,
          body: body.body ?? null,
          link: body.link ?? null,
        });
        if (error) throw new HttpError(500, error.message);
        return NextResponse.json({ ok: true });
      }

      default:
        throw new HttpError(400, "Unknown op.");
    }
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[notifications] unexpected error:", err);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
