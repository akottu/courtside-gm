/**
 * Weekly missions — 3 rotating challenges that refresh every Monday.
 * Checked client-side against the user's game history for the current week.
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
    description: "Play 3 games this week",
    emoji: "🎮",
    check: (games) => games.length >= 3,
  },
  {
    id: "win-3",
    name: "Triple Threat",
    description: "Win 3 games this week",
    emoji: "🏆",
    check: (games) => games.filter((g) => g.user_won).length >= 3,
  },
  {
    id: "diff-pools",
    name: "Pool Hopper",
    description: "Play 3 different pools",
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
    description: "Win 3 games in a row",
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

/** Get the current ISO week string like "2026-W45". */
export function currentWeek(): string {
  const now = new Date();
  const eastern = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" }));
  const jan1 = new Date(eastern.getFullYear(), 0, 1);
  const dayOfYear = Math.floor((eastern.getTime() - jan1.getTime()) / 86400000) + 1;
  const weekNum = Math.ceil((dayOfYear + jan1.getDay()) / 7);
  return `${eastern.getFullYear()}-W${String(weekNum).padStart(2, "0")}`;
}

/** Get the 3 missions for a given week. */
export function getMissions(week: string): Mission[] {
  const hash = weekHash(week);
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

/** Check mission completion for the current week's games. */
export function checkMissions(missions: Mission[], weekGames: GameRecord[]): { mission: Mission; completed: boolean }[] {
  return missions.map((mission) => ({
    mission,
    completed: mission.check(weekGames),
  }));
}
