import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { COINS } from "@/domain/progression/coins";
import type { GameRecord } from "@/domain/gameRecord";
import {
  checkMissions,
  currentDay,
  currentMonth,
  currentWeek,
  dayStartUtc,
  draftPlay,
  getMissions,
  getMonthlyMissions,
  getWeeklyMissions,
  MISSION_COLUMNS,
  monthStartUtc,
  weekStartUtc,
  type MissionPeriodReport,
  type MissionPlay,
  type MissionsReport,
} from "@/domain/progression/missions";
import { grant } from "./coinLedger";

function rows<T>(res: { data: unknown; error: { message: string } | null }, what: string): T[] {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return (res.data ?? []) as T[];
}

/**
 * Everything a player played since `from`, as missions read it: drafts
 * (games rows), the four daily puzzles, and their finishes in group games.
 */
export async function missionPlays(db: SupabaseClient, userId: string, from: string): Promise<MissionPlay[]> {
  const [games, perfect, higherLower, beat, rescue, groups] = await Promise.all([
    // Group games' rows (mode "group") are left out: their finishes count from group_members below.
    db.from("games").select(MISSION_COLUMNS).eq("user_id", userId).neq("mode", "group").gte("played_at", from),
    // Perfect Team's tries only: the other daily puzzles' rated tries ("<format>:<day>") come from their own tables.
    db
      .from("puzzle_attempts")
      .select("result, created_at")
      .eq("user_id", userId)
      .gte("created_at", from)
      .not("puzzle_id", "like", "%:%"),
    db.from("higher_lower_runs").select("created_at").eq("user_id", userId).gte("created_at", from),
    db
      .from("beat_number_results")
      .select("won, series_result, created_at")
      .eq("user_id", userId)
      .gte("created_at", from),
    db
      .from("rescue_job_results")
      .select("won, series_result, created_at")
      .eq("user_id", userId)
      .gte("created_at", from),
    db
      .from("group_members")
      .select("place, group_matches!inner(mode, category, status, last_move_at)")
      .eq("user_id", userId)
      .eq("group_matches.status", "done")
      .gte("group_matches.last_move_at", from),
  ]);
  const puzzle = (mode: string, created_at: string, won: boolean | null, series: string | null): MissionPlay => ({
    played_at: created_at,
    kind: "puzzle",
    mode,
    category: null,
    user_won: won,
    series_result: series,
    user_avg_rating: null,
    cpu_avg_rating: null,
    challenge_week: null,
  });
  type GroupJoin = { mode: string; category: string; last_move_at: string };
  return [
    ...rows<GameRecord>(games, "games").map(draftPlay),
    ...rows<{ result: number; created_at: string }>(perfect, "puzzle_attempts").map((r) =>
      puzzle("perfect-team", r.created_at, r.result === 0.5 ? null : r.result === 1, null),
    ),
    ...rows<{ created_at: string }>(higherLower, "higher_lower_runs").map((r) =>
      puzzle("higher-lower", r.created_at, null, null),
    ),
    ...rows<{ won: boolean; series_result: string; created_at: string }>(beat, "beat_number_results").map((r) =>
      puzzle("beat-the-number", r.created_at, r.won, r.series_result),
    ),
    ...rows<{ won: boolean; series_result: string; created_at: string }>(rescue, "rescue_job_results").map((r) =>
      puzzle("rescue-job", r.created_at, r.won, r.series_result),
    ),
    ...rows<{ place: number | null; group_matches: GroupJoin | GroupJoin[] }>(groups, "group_members").map((r) => {
      const g = Array.isArray(r.group_matches) ? r.group_matches[0] : r.group_matches;
      return {
        played_at: g.last_move_at,
        kind: "group" as const,
        mode: g.mode,
        category: g.category,
        user_won: r.place === null ? null : r.place === 1,
        series_result: null,
        user_avg_rating: null,
        cpu_avg_rating: null,
        challenge_week: null,
      };
    }),
  ];
}

const PERIODS = [
  {
    period: "daily",
    source: "mission",
    each: COINS.MISSION_COMPLETE,
    all: COINS.ALL_MISSIONS_BONUS,
  },
  {
    period: "weekly",
    source: "weekly_mission",
    each: COINS.WEEKLY_MISSION_COMPLETE,
    all: COINS.ALL_WEEKLY_MISSIONS_BONUS,
  },
  {
    period: "monthly",
    source: "monthly_mission",
    each: COINS.MONTHLY_MISSION_COMPLETE,
    all: COINS.ALL_MONTHLY_MISSIONS_BONUS,
  },
] as const;

/**
 * The player's daily, weekly and monthly missions with how far along each
 * is, from everything they've played this period. With `pay`, any mission
 * done and not yet paid is paid now (each once: the ledger is keyed by the
 * period and slot), so a puzzle or group game that finished one pays out the
 * next time the missions are checked. Returns the coins paid by period.
 */
export async function missionStatus(
  db: SupabaseClient,
  userId: string,
  pay: boolean,
  now: Date = new Date(),
): Promise<MissionsReport & { paid: Record<"daily" | "weekly" | "monthly", number> }> {
  const dayFrom = dayStartUtc(now).toISOString();
  const weekFrom = weekStartUtc(now).toISOString();
  const monthFrom = monthStartUtc(now).toISOString();
  // One read covers all three: a week can start in last month.
  const plays = await missionPlays(db, userId, weekFrom < monthFrom ? weekFrom : monthFrom);
  const since = (from: string) => plays.filter((p) => p.played_at >= from);
  const keys = { daily: currentDay(), weekly: currentWeek(), monthly: currentMonth() };
  const drawn = {
    daily: checkMissions(getMissions(keys.daily), since(dayFrom)),
    weekly: checkMissions(getWeeklyMissions(keys.weekly), since(weekFrom)),
    monthly: checkMissions(getMonthlyMissions(keys.monthly), since(monthFrom)),
  };
  const paid = { daily: 0, weekly: 0, monthly: 0 };
  if (pay) {
    // What's already in the ledger for these periods, so a mission paid before costs no more writes.
    const refs = PERIODS.flatMap(({ period }) => ["0", "1", "2", "all"].map((slot) => `${keys[period]}:${slot}`));
    const { data: had, error } = await db
      .from("coin_awards")
      .select("source, ref")
      .eq("user_id", userId)
      .in(
        "source",
        PERIODS.map((p) => p.source),
      )
      .in("ref", refs);
    if (error) throw new Error(`coin ledger: ${error.message}`);
    const done = new Set((had ?? []).map((r) => `${r.source}|${r.ref}`));
    for (const { period, source, each, all } of PERIODS) {
      const results = drawn[period];
      const owed = (ref: string) => !done.has(`${source}|${ref}`);
      for (let i = 0; i < results.length; i++) {
        const ref = `${keys[period]}:${i}`;
        if (results[i].completed && owed(ref)) paid[period] += await grant(db, userId, source, ref, each);
      }
      const ref = `${keys[period]}:all`;
      if (results.length > 0 && results.every((r) => r.completed) && owed(ref))
        paid[period] += await grant(db, userId, source, ref, all);
    }
  }
  const report = (period: "daily" | "weekly" | "monthly"): MissionPeriodReport => {
    const p = PERIODS.find((x) => x.period === period)!;
    return {
      key: keys[period],
      each: p.each,
      bonus: p.all,
      missions: drawn[period].map((r) => ({
        id: r.mission.id,
        name: r.mission.name,
        description: r.mission.description,
        emoji: r.mission.emoji,
        have: r.progress.have,
        need: r.progress.need,
        ...(r.progress.unit ? { unit: r.progress.unit } : {}),
        completed: r.completed,
      })),
    };
  };
  return { daily: report("daily"), weekly: report("weekly"), monthly: report("monthly"), paid };
}
