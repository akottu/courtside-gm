"use client";

import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/AuthContext";
import { supabase } from "@/lib/supabase";
import { currentWeek, getMissions, checkMissions } from "@/lib/missions";
import type { GameRecord } from "@/lib/gameRecords";

export default function WeeklyMissions() {
  const { user } = useAuth();
  const [weekGames, setWeekGames] = useState<GameRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const week = currentWeek();
  const missions = useMemo(() => getMissions(week), [week]);

  useEffect(() => {
    if (!user || !supabase) {
      setLoading(false);
      return;
    }
    let cancelled = false;

    (async () => {
      // Get this week's start (Monday) in Eastern time
      const now = new Date();
      const eastern = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" }));
      const dayOfWeek = eastern.getDay(); // 0=Sun, 1=Mon
      const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
      const monday = new Date(eastern);
      monday.setDate(monday.getDate() - diffToMonday);
      monday.setHours(0, 0, 0, 0);

      const { data } = await supabase
        .from("games")
        .select("*")
        .eq("user_id", user.id)
        .gte("played_at", monday.toISOString())
        .order("played_at", { ascending: true });

      if (!cancelled) {
        setWeekGames((data ?? []) as GameRecord[]);
        setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [user]);

  if (!user || loading) return null;

  const results = checkMissions(missions, weekGames);
  const completedCount = results.filter((r) => r.completed).length;
  const allDone = completedCount === 3;

  return (
    <div className="w-full rounded-xl border border-neutral-800 bg-neutral-900/60 px-4 py-3">
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-bold uppercase tracking-widest text-neutral-500">Weekly Missions</p>
        <span className="text-[10px] font-semibold text-neutral-600">{completedCount}/3</span>
      </div>

      <div className="mt-2 space-y-2">
        {results.map(({ mission, completed }) => (
          <div
            key={mission.id}
            className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 ${
              completed ? "bg-emerald-500/10" : "bg-neutral-800/50"
            }`}
          >
            <span className="text-lg">{completed ? "✅" : mission.emoji}</span>
            <div className="min-w-0 flex-1">
              <p className={`text-xs font-bold ${completed ? "text-emerald-400" : "text-neutral-300"}`}>
                {mission.name}
              </p>
              <p className="text-[11px] text-neutral-500">{mission.description}</p>
            </div>
          </div>
        ))}
      </div>

      {allDone && (
        <p className="mt-2 text-center text-xs font-bold text-amber-400">
          🎉 All missions complete!
        </p>
      )}
    </div>
  );
}
