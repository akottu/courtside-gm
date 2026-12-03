import { NextResponse } from "next/server";
import { authedUser, HttpError } from "@/server/apiServer";
import { getAdminClient } from "@/server/supabaseAdmin";
import { isBot } from "@/domain/pvp/bots";

// Every database read here is fresh: Next would otherwise keep a fetch whose URL repeats.
export const fetchCache = "force-no-store";

export const runtime = "nodejs";

/**
 * Deletes the signed-in player's account and everything tied to it.
 *
 * Deleting the auth user cascades to the profile, which cascades to games,
 * ratings, coins, head-to-head matches, Franchise teams, chat, friendships
 * and notifications. A few places keep a name or id without a cascade, so
 * those are cleared first: group seats and challenge links show "Deleted GM",
 * and a match's winner is unset.
 */
export async function POST(request: Request) {
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Accounts aren't set up on this site." }, { status: 500 });
  try {
    const user = await authedUser(db, request);
    if (isBot(user.id)) throw new HttpError(400, "Not for this account.");
    const uid = user.id;

    const steps: PromiseLike<{ error: { message: string } | null }>[] = [
      db.from("matches").update({ winner_id: null }).eq("winner_id", uid),
      db.from("challenges").delete().eq("creator_id", uid),
      db
        .from("challenges")
        .update({ challenger_id: null, challenger_name: "Deleted GM", challenger_avatar: null })
        .eq("challenger_id", uid),
      db.from("group_members").update({ name: "Deleted GM" }).eq("user_id", uid),
      db.from("chat_messages").delete().eq("user_id", uid),
      db.from("global_chat").delete().eq("user_id", uid),
      db.from("poll_votes").delete().eq("user_id", uid),
    ];
    for (const step of steps) {
      const { error } = await step;
      if (error) throw new Error(error.message);
    }

    const { error } = await db.auth.admin.deleteUser(uid);
    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error("[account delete]", e);
    return NextResponse.json({ error: "Couldn't delete the account. Try again, or email us." }, { status: 500 });
  }
}
