"use client";

import Icon, { EmojiIcon } from "@/components/ui/Icon";
import { card } from "@/components/ui";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/hooks/AuthContext";
import { COINS } from "@/domain/progression/coins";
import { useStreak } from "@/hooks/useStreak";
import { supabase } from "@/data/supabase";
import {
  checkMissions,
  currentDay,
  currentMonth,
  currentWeek,
  getMissions,
  MISSION_COLUMNS,
  getMonthlyMissions,
  getWeeklyMissions,
  monthStartUtc,
  weekStartUtc,
  type Mission,
} from "@/domain/progression/missions";
import type { GameRecord } from "@/domain/gameRecord";

type Period = "daily" | "weekly" | "monthly";

interface MissionResult {
  mission: Mission;
  completed: boolean;
}

const PERIODS: Period[] = ["daily", "weekly", "monthly"];

const LABEL: Record<Period, string> = { daily: "Daily", weekly: "Weekly", monthly: "Monthly" };

/** Coins for each mission, and for finishing all three. */
const PAY: Record<Period, { each: number; all: number }> = {
  daily: { each: COINS.MISSION_COMPLETE, all: COINS.ALL_MISSIONS_BONUS },
  weekly: { each: COINS.WEEKLY_MISSION_COMPLETE, all: COINS.ALL_WEEKLY_MISSIONS_BONUS },
  monthly: { each: COINS.MONTHLY_MISSION_COMPLETE, all: COINS.ALL_MONTHLY_MISSIONS_BONUS },
};

/** Each period's accent: done rows, the count and the check. */
const ACCENT: Record<Period, { text: string; bg: string; bar: string }> = {
  daily: { text: "text-emerald-400", bg: "bg-emerald-500/10", bar: "bg-emerald-400" },
  weekly: { text: "text-sky-400", bg: "bg-sky-500/10", bar: "bg-sky-400" },
  monthly: { text: "text-fuchsia-400", bg: "bg-fuchsia-500/10", bar: "bg-fuchsia-400" },
};

/** Midnight Eastern today, as a UTC Date. */
function dayStartUtc(): Date {
  const now = new Date();
  const inEastern = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" }));
  const diffMs = now.getTime() - inEastern.getTime();
  inEastern.setHours(0, 0, 0, 0);
  return new Date(inEastern.getTime() + diffMs);
}

/** "Dec 1": when this month's missions roll over. */
function nextMonthLabel(): string {
  const eastern = new Date(new Date().toLocaleString("en-US", { timeZone: "America/New_York" }));
  const next = new Date(eastern.getFullYear(), eastern.getMonth() + 1, 1);
  return next.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/**
 * Your streak and every mission at once: daily, weekly and monthly side by
 * side on a wide screen, one tab at a time on a phone.
 */
export default function StreakAndMissions() {
  const { user } = useAuth();
  const { streak, bestStreak, lastDate } = useStreak();
  const [results, setResults] = useState<Record<Period, MissionResult[]> | null>(null);
  const [tab, setTab] = useState<Period>("daily");

  const day = currentDay();
  const week = currentWeek();
  const month = currentMonth();
  const missions = useMemo(
    () => ({ daily: getMissions(day), weekly: getWeeklyMissions(week), monthly: getMonthlyMissions(month) }),
    [day, week, month],
  );

  useEffect(() => {
    if (!user || !supabase) return;
    let cancelled = false;
    void (async () => {
      const todayStart = dayStartUtc().toISOString();
      const weekStart = weekStartUtc().toISOString();
      const monthStart = monthStartUtc().toISOString();
      // One fetch covers all three: a week can start in last month.
      const from = weekStart < monthStart ? weekStart : monthStart;
      const { data } = await supabase
        .from("games")
        .select(MISSION_COLUMNS)
        .eq("user_id", user.id)
        .gte("played_at", from)
        .order("played_at", { ascending: true });
      if (cancelled) return;
      const games = (data ?? []) as GameRecord[];
      const since = (start: string) => games.filter((g) => g.played_at >= start);
      setResults({
        daily: checkMissions(missions.daily, since(todayStart)),
        weekly: checkMissions(missions.weekly, since(weekStart)),
        monthly: checkMissions(missions.monthly, since(monthStart)),
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [user, missions]);

  if (!user) return null;

  const resets: Record<Period, string> = {
    daily: "resets midnight ET",
    weekly: "resets Monday",
    monthly: `resets ${nextMonthLabel()}`,
  };
  const playedToday = lastDate === day;

  return (
    <section aria-labelledby="missions-h" className={`${card} flex flex-col gap-4 p-4 sm:p-5`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="missions-h" className="text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">
          Missions
        </h2>
        {streak > 0 ? (
          <span className="inline-flex items-center gap-2 rounded-full bg-brand-selected px-3 py-1.5 text-sm font-bold text-brand-400">
            <Icon name="local_fire_department" /> {streak}-day streak
            <span className="font-normal text-brand-500/70">
              {playedToday ? "· safe for today" : "· play today to keep it"}
              {bestStreak > streak && ` · best ${bestStreak}`}
            </span>
          </span>
        ) : bestStreak > 0 ? (
          <span className="text-sm text-neutral-400">No streak going. Play today to start one.</span>
        ) : null}
      </div>

      {/* Phone: one period at a time. */}
      <div className="flex gap-1 rounded-xl bg-neutral-900/70 p-1 md:hidden" role="tablist">
        {PERIODS.map((p) => {
          const done = results?.[p].filter((r) => r.completed).length;
          return (
            <button
              key={p}
              role="tab"
              aria-selected={tab === p}
              onClick={() => setTab(p)}
              className={`min-h-10 flex-1 rounded-lg text-sm font-semibold transition ${
                tab === p ? "bg-neutral-800 text-white" : "text-neutral-400"
              }`}
            >
              {LABEL[p]}
              {done !== undefined && <span className={`ml-1.5 ${done === 3 ? ACCENT[p].text : ""}`}>{done}/3</span>}
            </button>
          );
        })}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {PERIODS.map((p) => (
          <div key={p} className={`min-w-0 flex-col gap-2 ${tab === p ? "flex" : "hidden"} md:flex`}>
            <MissionColumn period={p} results={results?.[p] ?? null} resets={resets[p]} />
          </div>
        ))}
      </div>
    </section>
  );
}

function MissionColumn({
  period,
  results,
  resets,
}: {
  period: Period;
  results: MissionResult[] | null;
  resets: string;
}) {
  const accent = ACCENT[period];
  const done = results?.filter((r) => r.completed).length ?? 0;
  const pay = PAY[period];
  return (
    <>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-[15px] font-extrabold text-white">
          {LABEL[period]}{" "}
          <span className={`font-mono text-sm ${done === 3 ? accent.text : "text-neutral-400"}`}>{done}/3</span>
        </h3>
        <span className="text-xs text-neutral-500">{resets}</span>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-neutral-800" aria-hidden>
        <div className={`h-full ${accent.bar} transition-all`} style={{ width: `${(done / 3) * 100}%` }} />
      </div>
      <ul className="flex flex-col gap-1.5">
        {results === null
          ? [0, 1, 2].map((i) => <li key={i} className="h-[58px] animate-pulse rounded-xl bg-neutral-900/70" />)
          : results.map((r) => (
              <li
                key={r.mission.id}
                className={`flex min-h-[58px] items-center gap-3 rounded-xl px-3 py-2 ${
                  r.completed ? accent.bg : "bg-neutral-900/60"
                }`}
              >
                <EmojiIcon
                  emoji={r.mission.emoji}
                  className={`shrink-0 text-lg ${r.completed ? accent.text : "text-neutral-500"}`}
                />
                <span className="min-w-0 flex-1">
                  <span className={`block text-sm font-semibold ${r.completed ? accent.text : "text-neutral-200"}`}>
                    {r.mission.name}
                  </span>
                  <span className="block text-xs leading-snug text-neutral-500">{r.mission.description}</span>
                </span>
                {r.completed ? (
                  <Icon name="check" className={`shrink-0 ${accent.text}`} />
                ) : (
                  <span className="shrink-0 font-mono text-xs font-bold text-brand-500/70">+{pay.each}</span>
                )}
              </li>
            ))}
      </ul>
      <p className="text-2xs text-neutral-500">
        All three: <span className="font-semibold text-brand-500/80">+{pay.all} bonus</span>
      </p>
    </>
  );
}
