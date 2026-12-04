import { NextResponse } from "next/server";
import { authedUser, HttpError } from "@/server/apiServer";
import { getAdminClient } from "@/server/supabaseAdmin";
import { isUuid } from "@/domain/ids";

// Every database read here is fresh: Next would otherwise keep a fetch whose URL repeats.
export const fetchCache = "force-no-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Body =
  | { op: "list"; limit?: number }
  | { op: "mark_read"; id?: string; all?: boolean }
  | { op: "invite"; targetId: string; path: string };

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const INVITE_PATH = new RegExp(`^/(match|group)/(${UUID})$`, "i");
/** How many notifications a list returns by default, and at most. */
const DEFAULT_LIST = 20;
const MAX_LIST = 50;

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
        if (
          body.limit !== undefined &&
          (typeof body.limit !== "number" || !Number.isInteger(body.limit) || body.limit < 1)
        ) {
          throw new HttpError(400, `limit must be a whole number from 1 to ${MAX_LIST}.`);
        }
        const limit = Math.min(body.limit ?? DEFAULT_LIST, MAX_LIST);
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
        if (body.all !== undefined && typeof body.all !== "boolean")
          throw new HttpError(400, "all must be true or false.");
        if (body.id !== undefined && !isUuid(body.id)) throw new HttpError(400, "Bad notification id.");
        if (body.all) {
          const { error } = await db
            .from("in_app_notifications")
            .update({ read: true })
            .eq("user_id", user.id)
            .eq("read", false);
          if (error) throw new HttpError(500, error.message);
        } else if (body.id) {
          const { error } = await db
            .from("in_app_notifications")
            .update({ read: true })
            .eq("id", body.id)
            .eq("user_id", user.id);
          if (error) throw new HttpError(500, error.message);
        }
        return NextResponse.json({ ok: true });
      }

      case "invite": {
        // Invite another player to a match or group draft the sender is in.
        // The server writes the wording and the link, so a notification can
        // never carry someone else's text or an outside link.
        const path = typeof body.path === "string" ? body.path.split(/[?#]/)[0] : "";
        const m = INVITE_PATH.exec(path);
        if (!m || typeof body.targetId !== "string") throw new HttpError(400, "Bad invite.");
        if (body.targetId === user.id) throw new HttpError(400, "You can't invite yourself.");
        const [, kind, id] = m;

        if (kind === "match") {
          const { data: match } = await db.from("matches").select("host_id, guest_id").eq("id", id).maybeSingle();
          if (!match || (match.host_id !== user.id && match.guest_id !== user.id)) {
            throw new HttpError(403, "You're not in that match.");
          }
        } else {
          const { data: group } = await db.from("group_matches").select("host_id").eq("id", id).maybeSingle();
          if (!group) throw new HttpError(404, "Game not found.");
          if (group.host_id !== user.id) {
            const { data: member } = await db
              .from("group_members")
              .select("user_id")
              .eq("match_id", id)
              .eq("user_id", user.id)
              .maybeSingle();
            if (!member) throw new HttpError(403, "You're not in that game.");
          }
        }

        const { data: target } = await db.from("profiles").select("id").eq("id", body.targetId).maybeSingle();
        if (!target) throw new HttpError(404, "Player not found.");

        const { data: me } = await db.from("profiles").select("display_name").eq("id", user.id).maybeSingle();
        const name = ((me?.display_name as string | undefined) ?? "").slice(0, 40) || "Someone";

        const { error } = await db.from("in_app_notifications").insert({
          user_id: body.targetId,
          type: "match_invite",
          title: `${name} invited you to a draft`,
          body: "Tap to join the game",
          link: `/${kind}/${id}`,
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
