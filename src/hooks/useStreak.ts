"use client";

import { useEffect, useState } from "react";
import { useAuth } from "./AuthContext";
import { supabase } from "@/data/supabase";
import { fetchMyProfile } from "@/data/myProfile";

export interface StreakData {
  streak: number;
  bestStreak: number;
  lastDate: string | null;
  loading: boolean;
}

/**
 * Returns the signed-in user's daily streak data.
 */
export function useStreak(): StreakData {
  const { user } = useAuth();
  const [data, setData] = useState<StreakData>({
    streak: 0,
    bestStreak: 0,
    lastDate: null,
    loading: true,
  });

  useEffect(() => {
    if (!user || !supabase) {
      setData({ streak: 0, bestStreak: 0, lastDate: null, loading: false });
      return;
    }
    let cancelled = false;
    (async () => {
      // The last day played and best streak are private: only get_my_profile() returns them.
      const { data: profile } = await fetchMyProfile(supabase, user.id);
      if (!cancelled && profile) {
        // Check if streak is still active (last played yesterday or today in Eastern)
        const lastDate = profile.streak_last_date as string | null;
        let activeStreak = Number(profile.streak_count ?? 0);

        if (lastDate) {
          // Get today in Eastern time
          const now = new Date();
          const eastern = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" }));
          const todayStr = `${eastern.getFullYear()}-${String(eastern.getMonth() + 1).padStart(2, "0")}-${String(eastern.getDate()).padStart(2, "0")}`;

          // Get yesterday in Eastern time
          const yesterday = new Date(eastern);
          yesterday.setDate(yesterday.getDate() - 1);
          const yesterdayStr = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, "0")}-${String(yesterday.getDate()).padStart(2, "0")}`;

          // Streak is active only if last play was today or yesterday
          if (lastDate !== todayStr && lastDate !== yesterdayStr) {
            activeStreak = 0; // Streak expired
          }
        }

        setData({
          streak: activeStreak,
          bestStreak: Number(profile.best_streak ?? 0),
          lastDate,
          loading: false,
        });
      } else if (!cancelled) {
        setData({ streak: 0, bestStreak: 0, lastDate: null, loading: false });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps -- only the player matters, not a fresh copy of the same user

  return data;
}
