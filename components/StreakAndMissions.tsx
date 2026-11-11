"use client";

import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/AuthContext";
import { useStreak } from "@/lib/useStreak";
import { supabase } from "@/lib/supabase";
import { currentDay, getMissions, checkMissions, type Mission } from "@/lib/missions";
import type { GameRecord } from "@/lib/gameRecords";

interface MissionResult {
  mission: Mission;
  completed: boolean;
}

/**
 * Combined compact streak + missions bar.
 * Tap "Missions 1/3" to expand and see the actual mission details.
 */
export default function StreakAndMissions() {
  const { user } = useAuth();
  const { streak, bestStreak } = useStreak();
  const [results, setResults] = useState<MissionResult[] | null>(null);
  const [expanded, setExpanded] = useState(false);

  const day = currentDay();
  const missions = useMemo(() => getMissions(day), [day]);

  useEffect(() => {
    if (!user || !supabase) return;
    let cancelled = false;
    (async () => {
      const now = new Date();
      const inEastern = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" }));
      const diffMs = now.getTime() - inEastern.getTime();
      inEastern.setHours(0, 0, 0, 0);
      const todayStart = new Date(inEastern.getTime() + diffMs);

      const { data } = await supabase
        .from("games")
        .select("*")
        .eq("user_id", user.id)
        .gte("played_at", todayStart.toISOString())
        .order("played_at", { ascending: true });
      if (!cancelled) {
        const checked = checkMissions(missions, (data ?? []) as GameRecord[]);
        setResults(checked.map((r, i) => ({ mission: missions[i], completed: r.completed })));
      }
    })();
    return () => { cancelled = true; };
  }, [user, missions]);

  if (!user) return null;
  const hasStreak = streak > 0;
  const completedCount = results?.filter((r) => r.completed).length ?? null;
  const hasMissions = completedCount !== null;
  if (!hasStreak && !hasMissions && bestStreak === 0) return null;

  return (
    <div className="flex w-full flex-col items-center gap-2">
      <div className="flex items-center gap-4 text-xs">
        {hasStreak ? (
          <span className="flex items-center gap-1 font-semibold text-amber-400">
            <span>🔥</span> {streak} day streak
          </span>
        ) : bestStreak > 0 ? (
          <span className="text-neutral-600">No streak — play today!</span>
        ) : null}
        {hasStreak && hasMissions && <span className="text-neutral-700">·</span>}
        {hasMissions && (
          <button
            onClick={() => setExpanded(!expanded)}
            className={`font-semibold transition ${completedCount === 3 ? "text-emerald-400" : "text-neutral-400 hover:text-neutral-300"}`}
          >
            Missions {completedCount}/3
            {completedCount === 3 && " ✓"}
            {completedCount !== 3 && <span className="ml-1 text-[10px]">{expanded ? "▲" : "▼"}</span>}
          </button>
        )}
      </div>

      {expanded && results && (
        <div className="w-full max-w-sm space-y-1.5">
          {results.map((r) => (
            <div
              key={r.mission.id}
              className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs ${
                r.completed ? "bg-emerald-500/10 text-emerald-400" : "bg-neutral-900/60 text-neutral-400"
              }`}
            >
              <span className="text-base">{r.mission.emoji}</span>
              <div className="flex-1">
                <span className="font-semibold">{r.mission.name}</span>
                <span className="ml-1.5 text-neutral-500">{r.mission.description}</span>
              </div>
              {r.completed && <span className="text-emerald-400">✓</span>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
