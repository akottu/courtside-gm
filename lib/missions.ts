/**
 * Daily missions — 3 rotating challenges that refresh every day.
 * Checked client-side against the user's game history for the current day.
 */

import type { GameRecord } from "./gameRecords";

export interface Mission {
  id: string;
  name: string;
  description: string;
  emoji: string;
  /** Check if this mission is complete given this week's games. */
  check: (games: GameRecord[]) => boolean;
}

/** All possible missions. 3 are chosen each week by hashing the week string. */
const ALL_MISSIONS: Mission[] = [
  {
    id: "sweep",
    name: "Clean Sweep",
    description: "Win a series 4-0",
    emoji: "🧹",
    check: (games) => games.some((g) => g.user_won && g.series_result === "4-0"),
  },
  {
    id: "underdog",
    name: "Underdog Win",
    description: "Win with a team rated under 75",
    emoji: "🐕",
    check: (games) => games.some((g) => g.user_won && g.user_avg_rating < 75),
  },
  {
    id: "play-3",
    name: "Active GM",
    description: "Play 3 games today",
    emoji: "🎮",
    check: (games) => games.length >= 3,
  },
  {
    id: "win-3",
    name: "Triple Threat",
    description: "Win 3 games today",
    emoji: "🏆",
    check: (games) => games.filter((g) => g.user_won).length >= 3,
  },
  {
    id: "diff-pools",
    name: "Pool Hopper",
    description: "Play 3 different pools today",
    emoji: "🏊",
    check: (games) => new Set(games.map((g) => g.category)).size >= 3,
  },
  {
    id: "team-85",
    name: "Stacked Roster",
    description: "Build an 85+ rated team",
    emoji: "💪",
    check: (games) => games.some((g) => g.user_avg_rating >= 85),
  },
  {
    id: "team-90",
    name: "Superteam",
    description: "Build a 90+ rated team",
    emoji: "⭐",
    check: (games) => games.some((g) => g.user_avg_rating >= 90),
  },
  {
    id: "game7-win",
    name: "Game 7 Hero",
    description: "Win a series that goes to Game 7",
    emoji: "🦸",
    check: (games) => games.some((g) => g.user_won && g.series_result === "4-3"),
  },
  {
    id: "legends-win",
    name: "Legend Status",
    description: "Win a game in a Legends pool",
    emoji: "👑",
    check: (games) => games.some((g) => g.user_won && ["hall-of-fame", "all-stars", "champions", "nba-75", "legends"].includes(g.category)),
  },
  {
    id: "decade-win",
    name: "Time Traveler",
    description: "Win in a decade pool",
    emoji: "⏰",
    check: (games) => games.some((g) => g.user_won && g.category.endsWith("-stars")),
  },
  {
    id: "modern-win",
    name: "Current Events",
    description: "Win in the Modern Day pool",
    emoji: "📱",
    check: (games) => games.some((g) => g.user_won && g.category === "modern-day"),
  },
  {
    id: "win-streak-3",
    name: "Hot Streak",
    description: "Win 3 in a row today",
    emoji: "🔥",
    check: (games) => {
      const sorted = [...games].sort((a, b) => new Date(a.played_at).getTime() - new Date(b.played_at).getTime());
      let streak = 0;
      for (const g of sorted) {
        streak = g.user_won ? streak + 1 : 0;
        if (streak >= 3) return true;
      }
      return false;
    },
  },
];

/** Simple deterministic hash to pick missions for a given week. */
function weekHash(week: string): number {
  let hash = 0;
  for (let i = 0; i < week.length; i++) {
    hash = ((hash << 5) - hash + week.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

/** Get today's date string in Eastern time like "2026-11-09". */
export function currentDay(): string {
  const now = new Date();
  const eastern = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" }));
  return `${eastern.getFullYear()}-${String(eastern.getMonth() + 1).padStart(2, "0")}-${String(eastern.getDate()).padStart(2, "0")}`;
}

/** Get the 3 missions for a given day. */
export function getMissions(day: string): Mission[] {
  const hash = weekHash(day);
  // Shuffle the pool deterministically and pick 3
  const indices = ALL_MISSIONS.map((_, i) => i);
  // Fisher-Yates with seeded random
  let seed = hash;
  for (let i = indices.length - 1; i > 0; i--) {
    seed = ((seed * 1103515245 + 12345) & 0x7fffffff);
    const j = seed % (i + 1);
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  return [ALL_MISSIONS[indices[0]], ALL_MISSIONS[indices[1]], ALL_MISSIONS[indices[2]]];
}

/** Check mission completion for the given games. */
export function checkMissions(missions: Mission[], games: GameRecord[]): { mission: Mission; completed: boolean }[] {
  return missions.map((mission) => ({
    mission,
    completed: mission.check(games),
  }));
}

// ============================================================
// WEEKLY MISSIONS — harder, cumulative across the week
// ============================================================

const ALL_WEEKLY_MISSIONS: Mission[] = [
  {
    id: "w-win-10",
    name: "Grinder",
    description: "Win 10 games this week",
    emoji: "⚙️",
    check: (games) => games.filter((g) => g.user_won).length >= 10,
  },
  {
    id: "w-play-20",
    name: "Marathon",
    description: "Play 20 games this week",
    emoji: "🏃",
    check: (games) => games.length >= 20,
  },
  {
    id: "w-pools-5",
    name: "Explorer",
    description: "Play 5 different pools this week",
    emoji: "🗺️",
    check: (games) => new Set(games.map((g) => g.category)).size >= 5,
  },
  {
    id: "w-sweep-3",
    name: "Broom Closet",
    description: "Get 3 sweeps (4-0) this week",
    emoji: "🧹",
    check: (games) => games.filter((g) => g.user_won && g.series_result === "4-0").length >= 3,
  },
  {
    id: "w-team-88",
    name: "All-Star GM",
    description: "Build an 88+ rated team",
    emoji: "🌟",
    check: (games) => games.some((g) => g.user_avg_rating >= 88),
  },
  {
    id: "w-win-streak-5",
    name: "Unstoppable",
    description: "Win 5 in a row this week",
    emoji: "💥",
    check: (games) => {
      const sorted = [...games].sort((a, b) => new Date(a.played_at).getTime() - new Date(b.played_at).getTime());
      let streak = 0;
      for (const g of sorted) {
        streak = g.user_won ? streak + 1 : 0;
        if (streak >= 5) return true;
      }
      return false;
    },
  },
  {
    id: "w-daily-3",
    name: "Dedicated",
    description: "Play on 3 different days this week",
    emoji: "📅",
    check: (games) => {
      const days = new Set(games.map((g) => g.played_at.slice(0, 10)));
      return days.size >= 3;
    },
  },
  {
    id: "w-game7-2",
    name: "Clutch Gene",
    description: "Win 2 Game 7s this week",
    emoji: "🦸",
    check: (games) => games.filter((g) => g.user_won && g.series_result === "4-3").length >= 2,
  },
  {
    id: "w-legends",
    name: "Hall of Famer",
    description: "Win in 3 different legend pools",
    emoji: "🏛️",
    check: (games) => {
      const legendPools = games.filter((g) => g.user_won && g.category.endsWith("-legends")).map((g) => g.category);
      return new Set(legendPools).size >= 3;
    },
  },
];

/** Get the current week string in Eastern time (Mon-based ISO week). */
export function currentWeek(): string {
  const now = new Date();
  const eastern = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" }));
  // Find Monday of this week
  const day = eastern.getDay();
  const diff = (day === 0 ? -6 : 1) - day;
  const monday = new Date(eastern);
  monday.setDate(eastern.getDate() + diff);
  return `${monday.getFullYear()}-W${String(monday.getMonth() + 1).padStart(2, "0")}-${String(monday.getDate()).padStart(2, "0")}`;
}

/** Get the start of the current week (Monday midnight Eastern) as UTC Date. */
export function weekStartUtc(): Date {
  const now = new Date();
  const inEastern = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" }));
  const diffMs = now.getTime() - inEastern.getTime();
  const day = inEastern.getDay();
  const daysBack = day === 0 ? 6 : day - 1; // back to Monday
  inEastern.setDate(inEastern.getDate() - daysBack);
  inEastern.setHours(0, 0, 0, 0);
  return new Date(inEastern.getTime() + diffMs);
}

/** Get 3 weekly missions for the current week. */
export function getWeeklyMissions(week: string): Mission[] {
  const hash = weekHash(week);
  const indices = ALL_WEEKLY_MISSIONS.map((_, i) => i);
  let seed = hash;
  for (let i = indices.length - 1; i > 0; i--) {
    seed = ((seed * 1103515245 + 12345) & 0x7fffffff);
    const j = seed % (i + 1);
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  return [ALL_WEEKLY_MISSIONS[indices[0]], ALL_WEEKLY_MISSIONS[indices[1]], ALL_WEEKLY_MISSIONS[indices[2]]];
}
