"use client";

import { useEffect, useState } from "react";
import { useAuth } from "./AuthContext";
import { supabase } from "./supabase";

/**
 * Returns the signed-in user's total CPU win count (for pool unlock checks).
 * Returns 0 for signed-out users or while loading.
 */
export function useWins(): { wins: number; loading: boolean } {
  const { user } = useAuth();
  const [wins, setWins] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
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
        .eq("user_won", true);
      if (!cancelled) {
        setWins(count ?? 0);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  return { wins, loading };
}
