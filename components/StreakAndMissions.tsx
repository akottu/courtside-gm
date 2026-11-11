"use client";

import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/AuthContext";
import { useStreak } from "@/lib/useStreak";
import { supabase } from "@/lib/supabase";
import { currentDay, getMissions, checkMissions } from "@/lib/missions";
import type { GameRecord } from "@/lib/gameRecords";

/**
 * Combined compact streak + missions bar.
 * One line: 🔥 2 streak · Missions 2/3
 * Renders nothing when signed out.
 */
export default function StreakAndMissions() {
  const { user } = useAuth();
  const { streak, bestStreak } = useStreak();
  const [completedCount, setCompletedCount] = useState<number | null>(null);

  const day = currentDay();
  const missions = useMemo(() => getMissions(day), [day]);

  useEffect(() => {
    if (!user || !supabase) return;
    let cancelled = false;
    (async () => {
      const now = new Date();
      const eastern = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" }));
      const todayStart = new Date(eastern);
      todayStart.setHours(0, 0, 0, 0);
      const { data } = await supabase
        .from("games")
        .select("*")
        .eq("user_id", user.id)
        .gte("played_at", todayStart.toISOString())
        .order("played_at", { ascending: true });
      if (!cancelled) {
        const results = checkMissions(missions, (data ?? []) as GameRecord[]);
        setCompletedCount(results.filter((r) => r.completed).length);
      }
    })();
    return () => { cancelled = true; };
  }, [user, missions]);

  if (!user) return null;
  const hasStreak = streak > 0;
  const hasMissions = completedCount !== null;
  if (!hasStreak && !hasMissions && bestStreak === 0) return null;

  return (
    <div className="flex w-full items-center justify-center gap-4 text-xs">
      {hasStreak ? (
        <span className="flex items-center gap-1 font-semibold text-amber-400">
          <span>🔥</span> {streak} day streak
        </span>
      ) : bestStreak > 0 ? (
        <span className="text-neutral-600">No streak — play today!</span>
      ) : null}
      {hasStreak && hasMissions && <span className="text-neutral-700">·</span>}
      {hasMissions && (
        <span className={`font-semibold ${completedCount === 3 ? "text-emerald-400" : "text-neutral-400"}`}>
          Missions {completedCount}/3
          {completedCount === 3 && " ✓"}
        </span>
      )}
    </div>
  );
}
