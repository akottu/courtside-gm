import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { NewGameRecord } from "@/domain/gameRecord";

/**
 * Saves a group game's rows as its players' own games (src/domain/pvp/groupGames).
 * Each series is written once: a row already saved (a retried finish, a replayed
 * round) is skipped. A failure is logged, never thrown: the group game itself
 * has already finished and been rated.
 */
export async function saveGroupGames(db: SupabaseClient, rows: NewGameRecord[]): Promise<void> {
  if (rows.length === 0) return;
  const { error } = await db
    .from("games")
    .upsert(rows, { onConflict: "group_match_id,user_id,group_series", ignoreDuplicates: true });
  if (error) console.warn("[group] couldn't save game rows:", error.message);
}
