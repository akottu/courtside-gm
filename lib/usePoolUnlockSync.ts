"use client";

import { useEffect, useRef } from "react";
import { useAuth } from "@/lib/AuthContext";
import { supabase } from "@/lib/supabase";
import { checkPoolUnlocks } from "@/lib/poolUnlocks";

/**
 * Retroactive pool unlock sync — runs once per session.
 *
 * Fetches all the user's winning games, extracts player IDs from each roster,
 * checks them against all pool unlock conditions, and updates unlocked_pools
 * with anything they've already earned but wasn't tracked yet.
 */
export function usePoolUnlockSync() {
  const { user } = useAuth();
  const ranRef = useRef(false);

  useEffect(() => {
    if (!user || !supabase || ranRef.current) return;
    ranRef.current = true;

    void (async () => {
      // Fetch current unlocked pools
      const { data: profile } = await supabase
        .from("profiles")
        .select("unlocked_pools")
        .eq("id", user.id)
        .single();

      const alreadyUnlocked = (profile?.unlocked_pools as string[]) ?? [];

      // Fetch all winning games with rosters
      const { data: games } = await supabase
        .from("games")
        .select("user_roster")
        .eq("user_id", user.id)
        .eq("user_won", true);

      if (!games || games.length === 0) return;

      // Check each winning roster against all conditions
      const allNewPools = new Set<string>();
      for (const game of games) {
        const roster = (game.user_roster as { player_id: number }[] | null) ?? [];
        const playerIds = roster.map((s) => s.player_id).filter(Boolean);
        if (playerIds.length === 0) continue;

        const combined = [...alreadyUnlocked, ...Array.from(allNewPools)];
        const newPools = checkPoolUnlocks(playerIds, combined);
        for (const p of newPools) allNewPools.add(p);
      }

      if (allNewPools.size === 0) return;

      // Update profile with newly discovered unlocks
      void Promise.resolve(
        supabase.rpc("unlock_pools", { pool_ids: Array.from(allNewPools) })
      ).catch(() => {});
    })();
  }, [user]);
}
