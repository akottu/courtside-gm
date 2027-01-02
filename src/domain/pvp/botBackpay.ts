/**
 * Back pay for the AI GMs: the coins a person would have been paid for the
 * games the bots played before bots were paid like people (2026-12). Pure:
 * src/server/botBackpay loads the games and what's already in the coin
 * ledger, this works out what's owed, and the ledger keys (the same keys
 * the live rewards use) make sure nothing is paid twice.
 *
 * Covered here: game coins (wins, losses, sweeps, Game 7s; Standard double),
 * Gauntlet levels, streak days and daily, weekly and monthly missions, each
 * on the Eastern day it was earned and held to that day's coin cap. Board
 * and Franchise prizes are paid by the boards' own payers.
 */
import { COINS, gameCoins } from "@/domain/progression/coins";
import {
  checkMissions,
  getMissions,
  getMonthlyMissions,
  getWeeklyMissions,
  type Mission,
} from "@/domain/progression/missions";
import { easternDayHour } from "@/domain/site/analyticsReport";
import type { GameRecord } from "@/domain/gameRecord";
import { isCpuGame, isHeadToHead } from "@/domain/modes/storedModes";

export interface LedgerRow {
  source: string;
  ref: string;
  amount: number;
  day: string;
}

export interface BackpayGame {
  id: string;
  played_at: string;
  mode: string;
  user_won: boolean;
  series_result: string;
  category: string;
  challenge_week: string | null;
  cpu_avg_rating: number | string;
  user_avg_rating: number | string;
}

/** "4-2" style, winner first, whatever order the row stored it in. */
const winnerFirst = (sr: string) => {
  const [a, b] = sr.split("-").map(Number);
  return `${Math.max(a, b)}-${Math.min(a, b)}`;
};

/** The Monday-based week id ("2026-W11-30") of an Eastern day ("2026-12-02"). */
export function weekOf(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  const back = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - back);
  return `${d.getUTCFullYear()}-W${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

const previousDay = (day: string) => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
};

/**
 * What a bot is owed for `games`, given the ledger rows it already has.
 * `cap` is the daily coin cap; `uncapped` the ledger sources that don't count toward it.
 */
export function planBackpay(
  games: BackpayGame[],
  existing: LedgerRow[],
  cap: number,
  uncapped: readonly string[],
): LedgerRow[] {
  const have = new Set(existing.map((r) => `${r.source}|${r.ref}`));
  const sorted = [...games].sort((a, b) => a.played_at.localeCompare(b.played_at));
  const dayOf = (g: BackpayGame) => easternDayHour(g.played_at).day;
  const wanted: LedgerRow[] = [];
  const want = (source: string, ref: string, amount: number, day: string) => {
    if (amount > 0 && !have.has(`${source}|${ref}`)) wanted.push({ source, ref, amount, day });
  };

  // Game coins, and Gauntlet levels (every fifth straight win).
  let gauntletStreak = 0;
  for (const g of sorted) {
    if (isHeadToHead(g)) continue; // paid when the online game finished
    if (g.mode === "group") continue; // group games pay through their own tables; these rows are history only
    const day = dayOf(g);
    want(
      "game",
      g.id,
      gameCoins({
        won: g.user_won,
        isPvp: false,
        seriesResult: winnerFirst(g.series_result),
        mode: g.mode,
      }).total,
      day,
    );
    if (g.mode === "gauntlet") {
      gauntletStreak = g.user_won ? gauntletStreak + 1 : 0;
      if (gauntletStreak > 0 && gauntletStreak % 5 === 0) want("gauntlet_level", g.id, COINS.GAUNTLET_LEVEL, day);
    }
  }

  // Streak days and missions: earned on the Standard side (where people get them).
  const days = new Map<string, BackpayGame[]>();
  for (const g of sorted) {
    const d = dayOf(g);
    days.set(d, [...(days.get(d) ?? []), g]);
  }
  const asRecords = (gs: BackpayGame[]) => gs as unknown as GameRecord[];
  const missions = (
    source: string,
    period: string,
    list: Mission[],
    gs: BackpayGame[],
    each: number,
    all: number,
    day: string,
  ) => {
    const results = checkMissions(list, asRecords(gs));
    results.forEach((r, i) => r.completed && want(source, `${period}:${i}`, each, day));
    if (results.length > 0 && results.every((r) => r.completed)) want(source, `${period}:all`, all, day);
  };
  const weeks = new Map<string, string[]>();
  const months = new Map<string, string[]>();
  for (const [day, gs] of Array.from(days)) {
    if (!gs.some(isCpuGame)) continue;
    if (days.has(previousDay(day))) want("streak", day, COINS.STREAK_DAY, day);
    missions("mission", day, getMissions(day), gs, COINS.MISSION_COMPLETE, COINS.ALL_MISSIONS_BONUS, day);
    weeks.set(weekOf(day), [...(weeks.get(weekOf(day)) ?? []), day]);
    months.set(day.slice(0, 7), [...(months.get(day.slice(0, 7)) ?? []), day]);
  }
  const gamesOn = (ds: string[]) => ds.flatMap((d) => days.get(d) ?? []);
  for (const [week, ds] of Array.from(weeks)) {
    const inWeek = Array.from(days.keys()).filter((d) => weekOf(d) === week);
    missions(
      "weekly_mission",
      week,
      getWeeklyMissions(week),
      gamesOn(inWeek),
      COINS.WEEKLY_MISSION_COMPLETE,
      COINS.ALL_WEEKLY_MISSIONS_BONUS,
      ds[ds.length - 1],
    );
  }
  for (const [month, ds] of Array.from(months)) {
    const inMonth = Array.from(days.keys()).filter((d) => d.startsWith(month));
    missions(
      "monthly_mission",
      month,
      getMonthlyMissions(month),
      gamesOn(inMonth),
      COINS.MONTHLY_MISSION_COMPLETE,
      COINS.ALL_MONTHLY_MISSIONS_BONUS,
      ds[ds.length - 1],
    );
  }

  // Each day's cap, counting what that day already paid.
  const used = new Map<string, number>();
  for (const r of existing) {
    if (!uncapped.includes(r.source)) used.set(r.day, (used.get(r.day) ?? 0) + r.amount);
  }
  const out: LedgerRow[] = [];
  for (const r of wanted.sort((a, b) => a.day.localeCompare(b.day))) {
    const room = cap - (used.get(r.day) ?? 0);
    const amount = Math.min(r.amount, room);
    if (amount <= 0) continue;
    used.set(r.day, (used.get(r.day) ?? 0) + amount);
    out.push({ ...r, amount });
  }
  return out;
}
