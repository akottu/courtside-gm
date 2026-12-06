/**
 * Missions: 3 drawn each day, 3 each week (Monday) and 3 each month, from
 * pools below. The draw is seeded by the period's key, so everyone gets the
 * same missions, and the server (src/server/rewards) checks the same ones it pays.
 */

import { random, withSeed } from "@/domain/rng";
import { dailyTheme } from "./dailyThemes";
import type { GameRecord } from "@/domain/gameRecord";

/** The only game columns missions read: select just these (rosters and logs are most of a row). */
export const MISSION_COLUMNS =
  "category, challenge_week, cpu_avg_rating, mode, played_at, series_result, user_avg_rating, user_won";

export interface Mission {
  id: string;
  name: string;
  description: string;
  emoji: string;
  /** Check if this mission is complete given the period's games. */
  check: (games: GameRecord[]) => boolean;
  /**
   * First period (day "2026-11-27", week "2026-W11-30" or month "2026-12")
   * this mission can be drawn in. Coins are keyed by a mission's slot, so a
   * mission added to a pool must not change a period that has already begun.
   */
  since?: string;
}

/** Games played in a mode other than Standard (and not head-to-head). */
const ALT_MODES = new Set([
  "blacktop",
  "full-gm",
  "deficit",
  "mystery",
  "nomination",
  "sunk-cost",
  "xfactor",
  "gauntlet",
  "playoff-run",
  "cinderella",
  "survivor",
  "second-price",
  "open-book",
  "luxury-tax",
  "steal",
  "bidding-war",
  "sealed-list",
  "package-deal",
  "falling-price",
  "downhill",
]);
const isAltMode = (g: GameRecord) => ALT_MODES.has(g.mode ?? "");
const isPvp = (g: GameRecord) => g.mode === "pvp_async" || g.mode === "pvp_live";
/** "standard" for plain CPU and head-to-head games, else the mode. */
const modeOf = (g: GameRecord) => (isAltMode(g) ? (g.mode as string) : "standard");
/** That day's Daily Draft, played on its day. */
const isDailyDraft = (g: GameRecord) => !g.challenge_week && g.category === dailyTheme(new Date(g.played_at)).theme.id;
/** Eastern calendar day a game was played on. */
const easternDay = (g: GameRecord) =>
  new Date(g.played_at).toLocaleDateString("en-CA", { timeZone: "America/New_York" });

/** All possible daily missions. 3 are chosen each day by hashing the date string. */
const ALL_MISSIONS: Mission[] = [
  // --- WINNING ---
  {
    id: "sweep",
    name: "Clean Sweep",
    description: "Win a series 4-0",
    emoji: "🧹",
    check: (games) => games.some((g) => g.user_won && g.series_result === "4-0"),
  },
  {
    id: "game7-win",
    name: "Game 7 Hero",
    description: "Win a series that goes to Game 7",
    emoji: "🦸",
    check: (games) => games.some((g) => g.user_won && g.series_result === "4-3"),
  },
  {
    id: "win-3",
    name: "Triple Threat",
    description: "Win 3 games today",
    emoji: "🏆",
    check: (games) => games.filter((g) => g.user_won).length >= 3,
  },
  {
    id: "win-5",
    name: "Dominant Day",
    description: "Win 5 games today",
    emoji: "👊",
    check: (games) => games.filter((g) => g.user_won).length >= 5,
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
  {
    id: "perfect-day",
    name: "Perfect Day",
    description: "Win every game you play today (min 3)",
    emoji: "💯",
    check: (games) => games.length >= 3 && games.every((g) => g.user_won),
  },
  {
    id: "comeback",
    name: "Comeback Kid",
    description: "Win after losing your first game today",
    emoji: "🔄",
    check: (games) => {
      const sorted = [...games].sort((a, b) => new Date(a.played_at).getTime() - new Date(b.played_at).getTime());
      return sorted.length >= 2 && !sorted[0].user_won && sorted.some((g) => g.user_won);
    },
  },

  // --- TEAM BUILDING ---
  {
    id: "underdog",
    name: "Underdog Win",
    description: "Win with a team rated under 75",
    emoji: "🐕",
    check: (games) => games.some((g) => g.user_won && g.user_avg_rating < 75),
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
    id: "budget-win",
    name: "Budget Build",
    description: "Win with a team rated under 80",
    emoji: "💰",
    check: (games) => games.some((g) => g.user_won && g.user_avg_rating < 80),
  },
  {
    id: "beat-better",
    name: "Giant Slayer",
    description: "Beat a CPU team rated higher than yours",
    emoji: "🗡️",
    check: (games) => games.some((g) => g.user_won && g.cpu_avg_rating > g.user_avg_rating),
  },

  // --- ACTIVITY ---
  {
    id: "play-3",
    name: "Active GM",
    description: "Play 3 games today",
    emoji: "🎮",
    check: (games) => games.length >= 3,
  },
  {
    id: "play-5",
    name: "Hoops Addict",
    description: "Play 5 games today",
    emoji: "🏀",
    check: (games) => games.length >= 5,
  },
  {
    id: "diff-pools",
    name: "Pool Hopper",
    description: "Play 3 different pools today",
    emoji: "🏊",
    check: (games) => new Set(games.map((g) => g.category)).size >= 3,
  },

  // --- POOL TYPES ---
  {
    id: "legends-win",
    name: "Legend Status",
    description: "Win in a Legends pool",
    emoji: "👑",
    check: (games) =>
      games.some((g) => g.user_won && ["hall-of-fame", "all-stars", "champions", "nba-75"].includes(g.category)),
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
    id: "team-legends-win",
    name: "Franchise Pride",
    description: "Win in a team legends pool",
    emoji: "🏟️",
    check: (games) => games.some((g) => g.user_won && g.category.endsWith("-legends")),
  },
  {
    id: "jersey-win",
    name: "Number Game",
    description: "Win in a jersey number pool",
    emoji: "👕",
    check: (games) => games.some((g) => g.user_won && g.category.startsWith("jersey-")),
  },
  {
    id: "analyst-win",
    name: "Expert Approved",
    description: "Win in an analyst list pool",
    emoji: "📋",
    check: (games) =>
      games.some(
        (g) =>
          g.user_won &&
          ["nick-wright-50", "simmons-pyramid", "espn-100", "ringer-top-40", "backpicks-goat", "hoopshype-25"].includes(
            g.category,
          ),
      ),
  },
  {
    id: "awards-win",
    name: "Hardware",
    description: "Win in an awards pool",
    emoji: "🏅",
    check: (games) =>
      games.some(
        (g) => g.user_won && ["mvps", "all-nba", "all-defense", "roty", "dpoy", "scoring-champs"].includes(g.category),
      ),
  },

  // --- HEAD-TO-HEAD ---
  {
    id: "pvp-win",
    name: "Rival Defeated",
    description: "Win an online game",
    emoji: "⚔️",
    check: (games) => games.some((g) => g.user_won && (g.mode === "pvp_async" || g.mode === "pvp_live")),
  },
  {
    id: "pvp-play",
    name: "Social Butterfly",
    description: "Play 2 online games today",
    emoji: "🦋",
    check: (games) => games.filter((g) => g.mode === "pvp_async" || g.mode === "pvp_live").length >= 2,
  },
  // --- Added Nov 27, 2026 ---
  {
    id: "mode-win",
    name: "Plot Twist",
    description: "Win a game in any alternative mode",
    emoji: "✨",
    since: "2026-11-27",
    check: (games) => games.some((g) => g.user_won && isAltMode(g)),
  },
  {
    id: "modes-2",
    name: "Mix It Up",
    description: "Play 2 different modes today",
    emoji: "🎲",
    since: "2026-11-27",
    check: (games) => new Set(games.map(modeOf)).size >= 2,
  },
  {
    id: "daily-win",
    name: "Daily Double",
    description: "Win today's Daily Draft",
    emoji: "📅",
    since: "2026-11-27",
    check: (games) => games.some((g) => g.user_won && isDailyDraft(g)),
  },
  {
    id: "challenge-try",
    name: "Challenger",
    description: "Play the weekly challenge",
    emoji: "🏆",
    since: "2026-11-27",
    check: (games) => games.some((g) => !!g.challenge_week),
  },
  {
    id: "gentleman-sweep",
    name: "Gentleman's Sweep",
    description: "Win a series 4-1",
    emoji: "🤝",
    since: "2026-11-27",
    check: (games) => games.some((g) => g.user_won && g.series_result === "4-1"),
  },
  {
    id: "upset-5",
    name: "Bracket Buster",
    description: "Beat a team rated 5+ higher than yours",
    emoji: "💥",
    since: "2026-11-27",
    check: (games) => games.some((g) => g.user_won && g.cpu_avg_rating - g.user_avg_rating >= 5),
  },
  {
    id: "team-88",
    name: "Contender",
    description: "Build an 88+ rated team",
    emoji: "💎",
    since: "2026-11-27",
    check: (games) => games.some((g) => g.user_avg_rating >= 88),
  },
  {
    id: "win-2-modes",
    name: "Versatile",
    description: "Win in 2 different modes today",
    emoji: "🧠",
    since: "2026-11-27",
    check: (games) => new Set(games.filter((g) => g.user_won).map(modeOf)).size >= 2,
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
  return draw(ALL_MISSIONS, day, EVEN_DRAW_FROM.day);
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
  // --- VOLUME ---
  {
    id: "w-win-10",
    name: "Grinder",
    description: "Win 10 games this week",
    emoji: "⚙️",
    check: (games) => games.filter((g) => g.user_won).length >= 10,
  },
  {
    id: "w-win-15",
    name: "Franchise Mode",
    description: "Win 15 games this week",
    emoji: "🏢",
    check: (games) => games.filter((g) => g.user_won).length >= 15,
  },
  {
    id: "w-play-20",
    name: "Marathon",
    description: "Play 20 games this week",
    emoji: "🏃",
    check: (games) => games.length >= 20,
  },
  {
    id: "w-play-30",
    name: "Iron Man",
    description: "Play 30 games this week",
    emoji: "🦾",
    check: (games) => games.length >= 30,
  },

  // --- CONSISTENCY ---
  {
    id: "w-daily-3",
    name: "Dedicated",
    description: "Play on 3 different days this week",
    emoji: "📅",
    check: (games) => {
      const days = new Set(games.map(easternDay));
      return days.size >= 3;
    },
  },
  {
    id: "w-daily-5",
    name: "Committed",
    description: "Play on 5 different days this week",
    emoji: "📆",
    check: (games) => {
      const days = new Set(games.map(easternDay));
      return days.size >= 5;
    },
  },
  {
    id: "w-daily-7",
    name: "No Days Off",
    description: "Play every day this week",
    emoji: "🗓️",
    check: (games) => {
      const days = new Set(games.map(easternDay));
      return days.size >= 7;
    },
  },

  // --- DOMINANCE ---
  {
    id: "w-sweep-3",
    name: "Broom Closet",
    description: "Get 3 sweeps (4-0) this week",
    emoji: "🧹",
    check: (games) => games.filter((g) => g.user_won && g.series_result === "4-0").length >= 3,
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
    id: "w-game7-2",
    name: "Clutch Gene",
    description: "Win 2 Game 7s this week",
    emoji: "🦸",
    check: (games) => games.filter((g) => g.user_won && g.series_result === "4-3").length >= 2,
  },
  {
    id: "w-win-rate-70",
    name: "Elite Record",
    description: "Win 70%+ of your games this week (min 10)",
    emoji: "📊",
    check: (games) => games.length >= 10 && games.filter((g) => g.user_won).length / games.length >= 0.7,
  },

  // --- TEAM BUILDING ---
  {
    id: "w-team-88",
    name: "All-Star GM",
    description: "Build an 88+ rated team",
    emoji: "🌟",
    check: (games) => games.some((g) => g.user_avg_rating >= 88),
  },
  {
    id: "w-team-92",
    name: "Dynasty Builder",
    description: "Build a 92+ rated team",
    emoji: "💎",
    check: (games) => games.some((g) => g.user_avg_rating >= 92),
  },
  {
    id: "w-underdog-3",
    name: "Moneyball",
    description: "Win 3 games with teams rated under 78",
    emoji: "📉",
    check: (games) => games.filter((g) => g.user_won && g.user_avg_rating < 78).length >= 3,
  },
  {
    id: "w-giant-slayer",
    name: "Giant Slayer",
    description: "Beat 3 CPU teams rated higher than yours",
    emoji: "🗡️",
    check: (games) => games.filter((g) => g.user_won && g.cpu_avg_rating > g.user_avg_rating).length >= 3,
  },

  // --- VARIETY ---
  {
    id: "w-pools-5",
    name: "Explorer",
    description: "Play 5 different pools this week",
    emoji: "🗺️",
    check: (games) => new Set(games.map((g) => g.category)).size >= 5,
  },
  {
    id: "w-pools-10",
    name: "World Tour",
    description: "Play 10 different pools this week",
    emoji: "🌍",
    check: (games) => new Set(games.map((g) => g.category)).size >= 10,
  },
  {
    id: "w-legends",
    name: "Hall of Famer",
    description: "Win in 3 different team legends pools",
    emoji: "🏛️",
    check: (games) => {
      const legendPools = games.filter((g) => g.user_won && g.category.endsWith("-legends")).map((g) => g.category);
      return new Set(legendPools).size >= 3;
    },
  },
  {
    id: "w-decades-3",
    name: "Time Machine",
    description: "Win in 3 different decade pools",
    emoji: "⏳",
    check: (games) => {
      const decades = games.filter((g) => g.user_won && g.category.endsWith("-stars")).map((g) => g.category);
      return new Set(decades).size >= 3;
    },
  },
  {
    id: "w-awards-2",
    name: "Trophy Case",
    description: "Win in 2 different awards pools",
    emoji: "🏆",
    check: (games) => {
      const awardPools = ["mvps", "all-nba", "all-defense", "roty", "dpoy", "scoring-champs"];
      const won = games.filter((g) => g.user_won && awardPools.includes(g.category)).map((g) => g.category);
      return new Set(won).size >= 2;
    },
  },

  // --- HEAD-TO-HEAD ---
  {
    id: "w-pvp-5",
    name: "Competitor",
    description: "Play 5 online games this week",
    emoji: "⚔️",
    check: (games) => games.filter((g) => g.mode === "pvp_async" || g.mode === "pvp_live").length >= 5,
  },
  {
    id: "w-pvp-win-3",
    name: "Online King",
    description: "Win 3 online games this week",
    emoji: "👑",
    check: (games) => games.filter((g) => g.user_won && (g.mode === "pvp_async" || g.mode === "pvp_live")).length >= 3,
  },
  // --- Added for the week of Nov 30, 2026 ---
  {
    id: "w-modes-4",
    name: "Renaissance GM",
    description: "Play 4 different modes this week",
    emoji: "🗺️",
    since: "2026-W11-30",
    check: (games) => new Set(games.map(modeOf)).size >= 4,
  },
  {
    id: "w-mode-wins-5",
    name: "Twist Master",
    description: "Win 5 alternative-mode games this week",
    emoji: "✨",
    since: "2026-W11-30",
    check: (games) => games.filter((g) => g.user_won && isAltMode(g)).length >= 5,
  },
  {
    id: "w-daily-win-3",
    name: "Daily Regular",
    description: "Win the Daily Draft on 3 different days",
    emoji: "📆",
    since: "2026-W11-30",
    check: (games) => new Set(games.filter((g) => g.user_won && isDailyDraft(g)).map(easternDay)).size >= 3,
  },
  {
    id: "w-challenge-win",
    name: "Challenge Accepted",
    description: "Win a weekly challenge run",
    emoji: "🏆",
    since: "2026-W11-30",
    check: (games) => games.some((g) => g.user_won && !!g.challenge_week),
  },
  {
    id: "w-gauntlet-5",
    name: "Gauntlet Runner",
    description: "Win 5 Gauntlet rounds this week",
    emoji: "🔥",
    since: "2026-W11-30",
    check: (games) => games.filter((g) => g.user_won && g.mode === "gauntlet").length >= 5,
  },
  {
    id: "w-playoff-title",
    name: "Banner Season",
    description: "Win a Playoff Run title",
    emoji: "👑",
    since: "2026-W11-30",
    check: (games) => games.some((g) => g.user_won && g.mode === "playoff-run"),
  },
  {
    id: "w-pvp-10",
    name: "Ranked Grinder",
    description: "Play 10 online games this week",
    emoji: "⚔️",
    since: "2026-W11-30",
    check: (games) => games.filter(isPvp).length >= 10,
  },
  {
    id: "w-pools-wins-6",
    name: "World Tour",
    description: "Win in 6 different pools this week",
    emoji: "🌍",
    since: "2026-W11-30",
    check: (games) => new Set(games.filter((g) => g.user_won).map((g) => g.category)).size >= 6,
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

/** The Eastern calendar date at `now`. */
function easternDate(now: Date): { year: number; month: number; day: number; weekday: number } {
  const [year, month, day] = now.toLocaleDateString("en-CA", { timeZone: "America/New_York" }).split("-").map(Number);
  // The weekday of a calendar date doesn't depend on the time zone.
  return { year, month, day, weekday: new Date(Date.UTC(year, month - 1, day)).getUTCDay() };
}

/**
 * Midnight Eastern at the start of a calendar date, as a UTC instant. The
 * offset is read at that midnight (US clocks change at 2am, never midnight),
 * so a week or month that crosses a clock change starts at the right hour.
 */
function easternMidnightUtc(year: number, month: number, day: number): Date {
  // 05:00Z is midnight EST or 1am EDT: either way, before that day's 2am change.
  const probe = new Date(Date.UTC(year, month - 1, day, 5));
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
  }).formatToParts(probe);
  const hour = Number(parts.find((p) => p.type === "hour")!.value);
  // At 05:00Z it's 00:00 Eastern in winter (UTC-5) and 01:00 in summer (UTC-4).
  const offsetHours = 5 - hour;
  return new Date(Date.UTC(year, month - 1, day, offsetHours));
}

/** Midnight Eastern today, as a UTC Date: when today's missions began. */
export function dayStartUtc(now: Date = new Date()): Date {
  const { year, month, day } = easternDate(now);
  return easternMidnightUtc(year, month, day);
}

/** Monday midnight Eastern of this week, as a UTC Date. */
export function weekStartUtc(now: Date = new Date()): Date {
  const { year, month, day, weekday } = easternDate(now);
  const daysBack = weekday === 0 ? 6 : weekday - 1; // back to Monday
  const monday = new Date(Date.UTC(year, month - 1, day - daysBack));
  return easternMidnightUtc(monday.getUTCFullYear(), monday.getUTCMonth() + 1, monday.getUTCDate());
}

/** Get 3 weekly missions for the current week. */
export function getWeeklyMissions(week: string): Mission[] {
  return draw(ALL_WEEKLY_MISSIONS, week, EVEN_DRAW_FROM.week);
}

// ============================================================
// MONTHLY MISSIONS — the long haul, across a calendar month (Eastern)
// ============================================================

const ALL_MONTHLY_MISSIONS: Mission[] = [
  {
    id: "m-win-40",
    name: "Forty Burger",
    description: "Win 40 games this month",
    emoji: "🏆",
    check: (games) => games.filter((g) => g.user_won).length >= 40,
  },
  {
    id: "m-play-75",
    name: "Season Ticket",
    description: "Play 75 games this month",
    emoji: "🎮",
    check: (games) => games.length >= 75,
  },
  {
    id: "m-days-20",
    name: "Regular Season",
    description: "Play on 20 different days this month",
    emoji: "🗓️",
    check: (games) => new Set(games.map(easternDay)).size >= 20,
  },
  {
    id: "m-modes-8",
    name: "Tour Guide",
    description: "Play 8 different modes this month",
    emoji: "🗺️",
    check: (games) => new Set(games.map(modeOf)).size >= 8,
  },
  {
    id: "m-daily-15",
    name: "Daily Devotee",
    description: "Play the Daily Draft on 15 different days",
    emoji: "📅",
    check: (games) => new Set(games.filter(isDailyDraft).map(easternDay)).size >= 15,
  },
  {
    id: "m-challenge-weeks-4",
    name: "Every Challenge",
    description: "Play 4 different weekly challenges",
    emoji: "⭐",
    check: (games) => new Set(games.filter((g) => !!g.challenge_week).map((g) => g.challenge_week)).size >= 4,
  },
  {
    id: "m-sweeps-10",
    name: "Sweeping Changes",
    description: "Get 10 sweeps (4-0) this month",
    emoji: "🧹",
    check: (games) => games.filter((g) => g.user_won && g.series_result === "4-0").length >= 10,
  },
  {
    id: "m-pools-20",
    name: "Pool Collector",
    description: "Win in 20 different pools this month",
    emoji: "🏊",
    check: (games) => new Set(games.filter((g) => g.user_won).map((g) => g.category)).size >= 20,
  },
  {
    id: "m-pvp-wins-15",
    name: "Online Contender",
    description: "Win 15 online games this month",
    emoji: "⚔️",
    check: (games) => games.filter((g) => g.user_won && isPvp(g)).length >= 15,
  },
];

/** This month in Eastern time, like "2026-11". */
export function currentMonth(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" }).slice(0, 7);
}

/** Midnight Eastern on the 1st of this month, as a UTC Date. */
export function monthStartUtc(now: Date = new Date()): Date {
  const { year, month } = easternDate(now);
  return easternMidnightUtc(year, month, 1);
}

/** Get 3 monthly missions for a month ("2026-11"). */
export function getMonthlyMissions(month: string): Mission[] {
  return draw(ALL_MONTHLY_MISSIONS, month, EVEN_DRAW_FROM.month);
}

/**
 * The first period of each kind drawn with the even shuffle. Earlier periods
 * keep the old draw so nobody's missions change mid-period (coins are paid
 * per period and slot). Must be later than the deploy that ships this.
 */
export const EVEN_DRAW_FROM = { day: "2026-12-15", week: "2026-W12-14", month: "2027-01" } as const;

/**
 * Three missions from a pool for one period, the same for everyone. Missions
 * whose `since` is after the period are left out, so adding to a pool never
 * changes a day, week or month that has already started.
 */
function draw(pool: Mission[], period: string, evenFrom: string): Mission[] {
  const eligible = pool.filter((m) => !m.since || m.since <= period);
  const indices = period >= evenFrom ? evenShuffle(eligible.length, period) : legacyShuffle(eligible.length, period);
  return [eligible[indices[0]], eligible[indices[1]], eligible[indices[2]]];
}

/** Every order equally likely: Fisher-Yates on the shared seeded random (domain/rng). */
function evenShuffle(n: number, period: string): number[] {
  return withSeed(`missions:${period}`, () => {
    const indices = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(random("draw") * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    return indices;
  });
}

/**
 * The original draw, kept only for periods before EVEN_DRAW_FROM. Its seed
 * math overflows float precision, so a few missions came up far more often
 * than others (see docs/standards/violations.md).
 */
function legacyShuffle(n: number, period: string): number[] {
  const indices = Array.from({ length: n }, (_, i) => i);
  let seed = weekHash(period);
  for (let i = n - 1; i > 0; i--) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const j = seed % (i + 1);
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  return indices;
}
