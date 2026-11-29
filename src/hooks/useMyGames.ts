"use client";

import { fetchUserGames } from "@/data/gameRecords";
import { fetchPublicProfile } from "@/data/profiles";
import { supabase } from "@/data/supabase";
import type { GameRecord } from "@/domain/gameRecord";
import { useAsync, type AsyncState } from "./useAsync";

export interface MyGames {
  games: GameRecord[];
  gmTitle: string | null;
  gmTitleReason: string | null;
}

/**
 * The signed-in player's saved games and GM title, for their profile page.
 * `reload` fetches again (the page's Retry button). Null user: nothing loads.
 */
export function useMyGames(userId: string | null): AsyncState<MyGames | null> & { reload: () => void } {
  return useAsync(async () => {
    if (!supabase || !userId) return null;
    const [games, profile] = await Promise.all([
      fetchUserGames(supabase, userId),
      fetchPublicProfile(supabase, userId),
    ]);
    if (!games.ok) throw new Error(games.error);
    return { games: games.games, gmTitle: profile?.gm_title ?? null, gmTitleReason: profile?.gm_title_reason ?? null };
  }, [userId]);
}
