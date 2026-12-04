import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isBot } from "@/domain/pvp/bots";
import { MAX_WAITING_GAMES } from "@/domain/pvp/pvp";
import { HttpError } from "./apiServer";

/**
 * A player may host at most MAX_WAITING_GAMES games still waiting for players,
 * head-to-head and group together; they cancel one to open another. Games they
 * joined, and games already under way, don't count. Bots keep their own schedule.
 */
export async function requireRoomForWaitingGame(db: SupabaseClient, userId: string): Promise<void> {
  if (isBot(userId)) return;
  const [matches, groups] = await Promise.all([
    db.from("matches").select("id", { count: "exact", head: true }).eq("host_id", userId).eq("status", "waiting"),
    db.from("group_matches").select("id", { count: "exact", head: true }).eq("host_id", userId).eq("status", "waiting"),
  ]);
  if (matches.error) throw new HttpError(500, matches.error.message);
  if (groups.error) throw new HttpError(500, groups.error.message);
  if ((matches.count ?? 0) + (groups.count ?? 0) >= MAX_WAITING_GAMES) {
    throw new HttpError(400, `You have ${MAX_WAITING_GAMES} games waiting for players. Cancel one to open another.`);
  }
}
