"use client";

import { useEffect, useState } from "react";
import { useAuth } from "./AuthContext";
import { supabase } from "@/data/supabase";

/**
 * Returns the signed-in user's total CPU win count (for pool unlock checks).
 * Returns 0 for signed-out users or while loading.
 */
export function useWins(): { wins: number; loading: boolean } {
  const { user, loading: authLoading } = useAuth();
  const [wins, setWins] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Still finding out who you are: not "signed out with no wins" yet.
    if (authLoading) return;
    if (!user || !supabase) {
      setWins(0);
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      const { count } = await supabase
        .from("games")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("user_won", true)
        // Group games' rows are history only: they don't count toward unlocks.
        .neq("mode", "group");
      if (!cancelled) {
        setWins(count ?? 0);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, authLoading]);

  return { wins, loading };
}
