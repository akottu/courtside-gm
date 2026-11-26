"use client";

import Icon, { EmojiIcon } from "@/components/Icon";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/AuthContext";
import { useStreak } from "@/lib/useStreak";
import { supabase } from "@/lib/supabase";
import {
  currentDay,
  currentWeek,
  getMissions,
  getWeeklyMissions,
  checkMissions,
  weekStartUtc,
  type Mission,
} from "@/lib/missions";
import type { GameRecord } from "@/lib/gameRecords";

interface MissionResult {
  mission: Mission;
  completed: boolean;
}

/**
 * Combined compact streak + missions bar.
 * Tap "Daily 1/3" or "Weekly 0/3" to expand and see mission details.
 */
export default function StreakAndMissions() {
  const { user } = useAuth();
  const { streak, bestStreak } = useStreak();
  const [dailyResults, setDailyResults] = useState<MissionResult[] | null>(null);
  const [weeklyResults, setWeeklyResults] = useState<MissionResult[] | null>(null);
  const [expanded, setExpanded] = useState<"daily" | "weekly" | null>(null);

  const day = currentDay();
  const week = currentWeek();
  const dailyMissions = useMemo(() => getMissions(day), [day]);
  const weeklyMissions = useMemo(() => getWeeklyMissions(week), [week]);

  useEffect(() => {
    if (!user || !supabase) return;
    let cancelled = false;
    (async () => {
      // Today's midnight Eastern → UTC
      const now = new Date();
      const inEastern = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" }));
      const diffMs = now.getTime() - inEastern.getTime();
      inEastern.setHours(0, 0, 0, 0);
      const todayStart = new Date(inEastern.getTime() + diffMs);

      // Monday midnight Eastern → UTC
      const weekStart = weekStartUtc();

      // Fetch this week's games (covers daily too since today ⊂ this week)
      const { data } = await supabase
        .from("games")
        .select("*")
        .eq("user_id", user.id)
        .gte("played_at", weekStart.toISOString())
        .order("played_at", { ascending: true });

      if (cancelled) return;
      const weekGames = (data ?? []) as GameRecord[];
      const todayGames = weekGames.filter((g) => g.played_at >= todayStart.toISOString());

      const dailyChecked = checkMissions(dailyMissions, todayGames);
      setDailyResults(dailyChecked.map((r, i) => ({ mission: dailyMissions[i], completed: r.completed })));

      const weeklyChecked = checkMissions(weeklyMissions, weekGames);
      setWeeklyResults(weeklyChecked.map((r, i) => ({ mission: weeklyMissions[i], completed: r.completed })));
    })();
    return () => {
      cancelled = true;
    };
  }, [user, dailyMissions, weeklyMissions]);

  if (!user) return null;
  const hasStreak = streak > 0;
  const dailyCount = dailyResults?.filter((r) => r.completed).length ?? null;
  const weeklyCount = weeklyResults?.filter((r) => r.completed).length ?? null;
  const hasMissions = dailyCount !== null;
  if (!hasStreak && !hasMissions && bestStreak === 0) return null;

  const toggle = (section: "daily" | "weekly") => {
    setExpanded((prev) => (prev === section ? null : section));
  };

  return (
    <div className="flex w-full flex-col items-start gap-2">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        {hasStreak ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1f1708] px-3 py-1.5 font-bold text-amber-400">
            <Icon name="local_fire_department" /> {streak}-day streak
          </span>
        ) : bestStreak > 0 ? (
          <span className="text-neutral-400">No streak going. Play today to start one.</span>
        ) : null}

        {hasMissions && (
          <span className="text-xs font-bold uppercase tracking-[0.14em] text-neutral-500">Missions</span>
        )}

        {dailyCount !== null && (
          <button
            onClick={() => toggle("daily")}
            className={`min-h-9 rounded-full border border-neutral-800 px-3 font-semibold transition ${dailyCount === 3 ? "text-emerald-400" : "text-neutral-300 hover:text-white"}`}
          >
            Daily {dailyCount}/3
            {dailyCount === 3 && (
              <>
                {" "}
                <Icon name="check" />
              </>
            )}
            {dailyCount !== 3 && (
              <span className="ml-1 text-[10px]">
                <Icon name={expanded === "daily" ? "keyboard_arrow_up" : "keyboard_arrow_down"} />
              </span>
            )}
          </button>
        )}

        {weeklyCount !== null && (
          <>
            <button
              onClick={() => toggle("weekly")}
              className={`min-h-9 rounded-full border border-neutral-800 px-3 font-semibold transition ${weeklyCount === 3 ? "text-blue-400" : "text-neutral-300 hover:text-white"}`}
            >
              Weekly {weeklyCount}/3
              {weeklyCount === 3 && (
                <>
                  {" "}
                  <Icon name="check" />
                </>
              )}
              {weeklyCount !== 3 && (
                <span className="ml-1 text-[10px]">
                  <Icon name={expanded === "weekly" ? "keyboard_arrow_up" : "keyboard_arrow_down"} />
                </span>
              )}
            </button>
          </>
        )}
      </div>

      {expanded === "daily" && dailyResults && <MissionList results={dailyResults} accent="emerald" />}

      {expanded === "weekly" && weeklyResults && <MissionList results={weeklyResults} accent="blue" />}
    </div>
  );
}

function MissionList({ results, accent }: { results: MissionResult[]; accent: "emerald" | "blue" }) {
  const completedBg = accent === "emerald" ? "bg-emerald-500/10 text-emerald-400" : "bg-blue-500/10 text-blue-400";
  const checkColor = accent === "emerald" ? "text-emerald-400" : "text-blue-400";

  return (
    <div className="w-full max-w-md space-y-1.5">
      {results.map((r) => (
        <div
          key={r.mission.id}
          className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs ${
            r.completed ? completedBg : "bg-neutral-900/60 text-neutral-400"
          }`}
        >
          <span className="text-base">
            <EmojiIcon emoji={r.mission.emoji} />
          </span>
          <div className="flex-1">
            <span className="font-semibold">{r.mission.name}</span>
            <span className="ml-1.5 text-neutral-500">{r.mission.description}</span>
          </div>
          {r.completed && <Icon name="check" className={checkColor} />}
        </div>
      ))}
    </div>
  );
}
