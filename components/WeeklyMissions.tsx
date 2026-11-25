"use client";

import Icon from "@/components/Icon";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/AuthContext";
import { supabase } from "@/lib/supabase";
import { currentDay, getMissions, checkMissions } from "@/lib/missions";
import type { GameRecord } from "@/lib/gameRecords";

export default function DailyMissions() {
  const { user } = useAuth();
  const [dayGames, setDayGames] = useState<GameRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);

  const day = currentDay();
  const missions = useMemo(() => getMissions(day), [day]);

  useEffect(() => {
    if (!user || !supabase) {
      setLoading(false);
      return;
    }
    let cancelled = false;

    (async () => {
      // Get today's start in Eastern time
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
        setDayGames((data ?? []) as GameRecord[]);
        setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [user]);

  if (!user || loading) return null;

  const results = checkMissions(missions, dayGames);
  const completedCount = results.filter((r) => r.completed).length;
  const allDone = completedCount === 3;

  // Collapsed view when all done
  if (allDone && !expanded) {
    return (
      <button
        onClick={() => setExpanded(true)}
        className="flex w-full items-center justify-between rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-4 py-3 text-left transition hover:bg-emerald-500/10"
      >
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold text-emerald-400">Daily Missions</span>
          <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-400">3/3</span>
        </div>
        <Icon name="keyboard_arrow_down" className="text-xs text-neutral-500" />
      </button>
    );
  }

  return (
    <div className="w-full rounded-xl border border-neutral-800 bg-neutral-900/60 px-4 py-3">
      <button
        onClick={() => allDone && setExpanded(false)}
        className="flex w-full items-center justify-between"
      >
        <p className="text-[10px] font-bold uppercase tracking-widest text-neutral-500">Daily Missions</p>
        <span className="text-[10px] font-semibold text-neutral-600">{completedCount}/3</span>
      </button>

      <div className="mt-2 space-y-2">
        {results.map(({ mission, completed }) => (
          <div
            key={mission.id}
            className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 ${
              completed ? "bg-emerald-500/10" : "bg-neutral-800/50"
            }`}
          >
            <span className={`h-5 w-5 flex-shrink-0 rounded text-center text-xs leading-5 font-bold ${
              completed ? "bg-emerald-500/30 text-emerald-400" : "bg-neutral-700 text-neutral-500"
            }`}>
              {completed ? <Icon name="check" /> : ""}
            </span>
            <div className="min-w-0 flex-1">
              <p className={`text-xs font-bold ${completed ? "text-emerald-400" : "text-neutral-300"}`}>
                {mission.name}
              </p>
              <p className="text-[11px] text-neutral-500">{mission.description}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
