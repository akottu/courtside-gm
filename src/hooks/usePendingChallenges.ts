"use client";

import { pollWhileVisible } from "./pollWhileVisible";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "./AuthContext";
import { supabase } from "@/data/supabase";

export interface PendingChallenge {
  id: string;
  host_name: string;
  category: string;
  mode: string | null;
  format: string;
  created_at: string;
}

/**
 * Challenges sent to you that you haven't answered: waiting 1v1 matches with
 * you as the invitee. Drives the red badge on Custom Game and the
 * Accept / Decline list on that screen. Refreshes every 30s.
 */
export function usePendingChallenges() {
  const { user } = useAuth();
  const [challenges, setChallenges] = useState<PendingChallenge[]>([]);

  const refresh = useCallback(async () => {
    if (!supabase || !user) {
      setChallenges([]);
      return;
    }
    const { data, error } = await supabase
      .from("matches")
      .select("id, host_name, category, mode, format, created_at")
      .eq("invitee_id", user.id)
      .eq("status", "waiting")
      .order("created_at", { ascending: false })
      .limit(20);
    // Before db/schema/04-matches.sql has run there's no invitee column.
    setChallenges(error ? [] : ((data ?? []) as PendingChallenge[]));
  }, [user]);

  useEffect(() => {
    void refresh();
    return pollWhileVisible(() => void refresh(), 2 * 60_000);
  }, [refresh]);

  return { challenges, refresh };
}
