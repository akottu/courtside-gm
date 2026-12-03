import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { COINS } from "@/domain/progression/coins";
import { isBot } from "@/domain/pvp/bots";
import { HttpError } from "./apiServer";

const DAY_MS = 24 * 60 * 60 * 1000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ClaimResult = "recorded" | "already";

/**
 * Records that `userId` came from `code`'s invite link (a username, or a profile
 * id). Only for an account under a week old, only once, and never your own link.
 * The coins are paid later, when the new player finishes a game (rewards.ts).
 */
export async function claimReferral(db: SupabaseClient, userId: string, code: string): Promise<ClaimResult> {
  const { data: me } = await db.from("profiles").select("created_at").eq("id", userId).maybeSingle();
  if (!me) throw new HttpError(404, "Profile not found.");
  const age = Date.now() - new Date(me.created_at as string).getTime();
  if (age > COINS.REFERRAL_WINDOW_DAYS * DAY_MS) throw new HttpError(409, "Invite links are for new accounts.");

  const column = UUID.test(code) ? "id" : "username";
  const { data: referrer } = await db.from("profiles").select("id").eq(column, code).maybeSingle();
  if (!referrer) throw new HttpError(404, "That invite link isn't valid.");
  const referrerId = referrer.id as string;
  if (referrerId === userId) throw new HttpError(400, "That's your own invite link.");
  if (isBot(referrerId)) throw new HttpError(400, "That invite link isn't valid.");

  const { error } = await db.from("referrals").insert({ user_id: userId, referrer_id: referrerId });
  if (error) {
    if (error.code === "23505") return "already";
    throw new Error(`referrals: ${error.message}`);
  }
  return "recorded";
}
