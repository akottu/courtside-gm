/**
 * Missions: 3 drawn each day, 3 each week (Monday) and 3 each month, from
 * pools below. The draw is seeded by the period's key, so everyone gets the
 * same missions, and the server (src/server/rewards) checks the same ones it pays.
 */

import { random, withSeed } from "@/domain/rng";
import { dailyTheme } from "./dailyThemes";
import type { GameRecord } from "@/domain/gameRecord";
import { MODE_CATALOG } from "@/domain/modes/catalog";
import { inPoolGroup, POOL_GROUPS, poolGroupNames } from "./missionGoals";

/** The only game columns missions read: select just these (rosters and logs are most of a row). */
export const MISSION_COLUMNS =
  "category, challenge_week, cpu_avg_rating, mode, played_at, series_result, user_avg_rating, user_won";

/**
 * One thing a player played, as missions read it: a draft saved as a games
 * row, a daily puzzle, or their finish in a group game. Every mode counts
 * toward the missions about playing and winning; the ones about team ratings,
 * series and pools read the plays that have them.
 */
export interface MissionPlay {
  played_at: string;
  kind: "draft" | "puzzle" | "group";
  /** games.mode for a draft ('cpu', 'pvp_async', 'blacktop'…), the puzzle's mode id, or the group game's mode. */
  mode: string | null;
  category: string | null;
  /** Won it; null when it has no winner (a Higher or Lower run, a drawn puzzle). */
  user_won: boolean | null;
  /** The series, winner first ("4-2"), when there was one. */
  series_result: string | null;
  user_avg_rating: number | null;
  cpu_avg_rating: number | null;
  challenge_week: string | null;
}

/** A games row (MISSION_COLUMNS) as a play. */
export function draftPlay(g: GameRecord): MissionPlay {
  return {
    played_at: g.played_at,
    kind: "draft",
    mode: g.mode ?? "cpu",
    category: g.category,
    user_won: g.user_won,
    series_result: g.series_result,
    user_avg_rating: g.user_avg_rating,
    cpu_avg_rating: g.cpu_avg_rating,
    challenge_week: g.challenge_week ?? null,
  };
}
const asPlay = (g: MissionPlay | GameRecord): MissionPlay => ("kind" in g ? g : draftPlay(g));

/** How far a mission is along: done when `have` reaches `need`. */
export interface MissionProgress {
  have: number;
  need: number;
  /** "rating": `have` is the best power so far (one decimal), not a count. */
  unit?: "rating";
}

/** A mission as written in a pool. */
export interface MissionDef {
  id: string;
  name: string;
  description: string;
  emoji: string;
  /** How far a period's plays get toward it (a count, or the best power). */
  have: (plays: MissionPlay[]) => number;
  need: number;
  unit?: "rating";
  /**
   * First period (day "2026-11-27", week "2026-W11-30" or month "2026-12")
   * this mission can be drawn in. Coins are keyed by a mission's slot, so a
   * mission added to a pool must not change a period that has already begun.
   */
  since?: string;
  /** Last period it can be drawn in: retired after it (for the same reason, never mid-period). */
  until?: string;
}

/** One mission as the missions card shows it: what it asks, how far along, and whether it's done. */
export interface MissionStatus {
  id: string;
  name: string;
  description: string;
  emoji: string;
  have: number;
  need: number;
  unit?: "rating";
  completed: boolean;
}

/** A period's three missions, its key ("2026-12-07", "2026-W12-07", "2026-12") and what each pays. */
export interface MissionPeriodReport {
  key: string;
  each: number;
  bonus: number;
  missions: MissionStatus[];
}

export type MissionsReport = Record<"daily" | "weekly" | "monthly", MissionPeriodReport>;

/** How far along a mission is, in words: "2/3", or for a team-rating one "best 87.4 / 90". */
export function missionProgressLabel(m: Pick<MissionStatus, "have" | "need" | "unit">): string {
  if (m.unit === "rating") return m.have > 0 ? `best ${m.have.toFixed(1)} / ${m.need}` : `none yet / ${m.need}`;
  return `${Math.min(m.have, m.need)}/${m.need}`;
}

/** A drawn mission: its pool entry, plus whether a period's plays complete it. */
export interface Mission extends MissionDef {
  check: (plays: (MissionPlay | GameRecord)[]) => boolean;
  progress: (plays: (MissionPlay | GameRecord)[]) => MissionProgress;
}

function finish(def: MissionDef): Mission {
  const progress = (plays: (MissionPlay | GameRecord)[]): MissionProgress => ({
    have: def.have(plays.map(asPlay)),
    need: def.need,
    ...(def.unit ? { unit: def.unit } : {}),
  });
  return { ...def, progress, check: (plays) => progress(plays).have >= def.need };
}

// ── What plays are ───────────────────────────────────────────────────────────

const H2H = new Set(["pvp_async", "pvp_live"]);
const isPvp = (g: MissionPlay) => g.kind === "draft" && H2H.has(g.mode ?? "");
const won = (g: MissionPlay) => g.user_won === true;
/**
 * The mode a play counts as, by the catalog's ids: Standard for plain CPU and
 * head-to-head games, The Cut for a group Gauntlet, else the mode itself. A
 * mode added later counts as itself with no change here.
 */
export function modeOf(g: MissionPlay): string {
  if (g.kind === "draft") return !g.mode || g.mode === "cpu" || H2H.has(g.mode) ? "standard" : g.mode;
  if (g.kind === "group") return g.mode === "gauntlet" ? "group-gauntlet" : (g.mode ?? "playoff-run");
  return g.mode ?? "puzzle";
}
/** A draft in any mode but Standard (an alternative mode or a solo run). */
const isAltMode = (g: MissionPlay) => g.kind === "draft" && modeOf(g) !== "standard";
const SOLO_RUNS = new Set(MODE_CATALOG.filter((m) => m.kind === "Solo").map((m) => m.id));
/** A game in a solo run (the Gauntlet, Cinderella, Survivor, and any run added later). */
const isSoloRun = (g: MissionPlay) => g.kind === "draft" && SOLO_RUNS.has(modeOf(g));
/** A group game: a finish in one with other GMs, or a Playoff Run against CPUs. */
const isGroupGame = (g: MissionPlay) => g.kind === "group" || (g.kind === "draft" && g.mode === "playoff-run");
const isPuzzle = (g: MissionPlay) => g.kind === "puzzle";
/** That day's Daily Draft, played on its day. */
const isDailyDraft = (g: MissionPlay) =>
  g.kind === "draft" && !g.challenge_week && g.category === dailyTheme(new Date(g.played_at)).theme.id;
/** Eastern calendar day a game was played on. */
const easternDay = (g: MissionPlay) =>
  new Date(g.played_at).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
const pool = (g: MissionPlay) => g.category ?? "";
const series = (g: MissionPlay, result: string) => won(g) && g.series_result === result;
const rated = (g: MissionPlay): g is MissionPlay & { user_avg_rating: number; cpu_avg_rating: number } =>
  g.user_avg_rating !== null && g.cpu_avg_rating !== null;

const count = (games: MissionPlay[], pick: (g: MissionPlay) => boolean) => games.filter(pick).length;
const distinct = <T>(games: MissionPlay[], pick: (g: MissionPlay) => boolean, key: (g: MissionPlay) => T) =>
  new Set(games.filter(pick).map(key)).size;
/** The longest run of wins in a row, in the order played (plays with no winner don't break it). */
function bestRun(games: MissionPlay[]): number {
  const sorted = [...games].filter((g) => g.user_won !== null).sort((a, b) => a.played_at.localeCompare(b.played_at));
  let run = 0;
  let best = 0;
  for (const g of sorted) {
    run = won(g) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}
/** Wins that came right after a loss. */
function bounceBacks(games: MissionPlay[]): number {
  const sorted = [...games].filter((g) => g.user_won !== null).sort((a, b) => a.played_at.localeCompare(b.played_at));
  return sorted.filter((g, i) => i > 0 && won(g) && sorted[i - 1].user_won === false).length;
}
/** The best power built (one decimal, rounded down so 89.96 doesn't show as 90.0). */
const bestTeam = (games: MissionPlay[]) =>
  Math.floor(Math.max(0, ...games.filter(rated).map((g) => g.user_avg_rating)) * 10) / 10;

/**
 * The first period of each kind with the missions added and retired on
 * Dec 7, 2026 (progress for every mission, none that reward playing less,
 * and missions for the puzzles, runs and group games). Each is after the
 * deploy, so no period already under way changes.
 */
export const DEC_REWORK_FROM = { day: "2026-12-08", week: "2026-W12-14", month: "2027-01" } as const;
/** The last period of each kind before it, for retired missions. */
const RETIRED_AFTER = { day: "2026-12-07", week: "2026-W12-07" } as const;

/** All possible daily missions. 3 are drawn each day. */
const ALL_MISSIONS: MissionDef[] = [
  // --- WINNING ---
  {
    id: "sweep",
    name: "Clean Sweep",
    description: "Win a series 4-0",
    emoji: "🧹",
    need: 1,
    have: (games) => count(games, (g) => series(g, "4-0")),
  },
  {
    id: "game7-win",
    name: "Game 7 Hero",
    description: "Win a series that goes to Game 7",
    emoji: "🦸",
    need: 1,
    have: (games) => count(games, (g) => series(g, "4-3")),
  },
  {
    id: "win-3",
    name: "Triple Threat",
    description: "Win 3 games today",
    emoji: "🏆",
    need: 3,
    have: (games) => count(games, won),
  },
  {
    id: "win-5",
    name: "Dominant Day",
    description: "Win 5 games today",
    emoji: "👊",
    need: 5,
    have: (games) => count(games, won),
  },
  {
    id: "win-streak-3",
    name: "Hot Streak",
    description: "Win 3 in a row today",
    emoji: "🔥",
    need: 3,
    have: bestRun,
  },
  {
    // Was "win every game you play today (min 3)", which made playing on after a win a risk. Until it's
    // retired it counts wins in a row, so a loss before or after doesn't take it away.
    id: "perfect-day",
    name: "Perfect Day",
    description: "Win 3 games in a row today (a loss before or after doesn't count against you)",
    emoji: "💯",
    until: RETIRED_AFTER.day,
    need: 3,
    have: bestRun,
  },
  {
    // Was "win after losing your first game today", out of reach once the first game was a win.
    id: "comeback",
    name: "Comeback Kid",
    description: "Win a game right after a loss",
    emoji: "🔄",
    need: 1,
    have: bounceBacks,
  },

  // --- TEAM BUILDING ---
  {
    id: "underdog",
    name: "Underdog Win",
    description: "Win with a team rated under 75",
    emoji: "🐕",
    need: 1,
    have: (games) => count(games, (g) => won(g) && rated(g) && g.user_avg_rating < 75),
  },
  {
    id: "team-85",
    name: "Stacked Roster",
    description: "Build an 85+ rated team",
    emoji: "💪",
    need: 85,
    unit: "rating",
    have: bestTeam,
  },
  {
    id: "team-90",
    name: "Superteam",
    description: "Build a 90+ rated team",
    emoji: "⭐",
    need: 90,
    unit: "rating",
    have: bestTeam,
  },
  {
    id: "budget-win",
    name: "Budget Build",
    description: "Win with a team rated under 80",
    emoji: "💰",
    need: 1,
    have: (games) => count(games, (g) => won(g) && rated(g) && g.user_avg_rating < 80),
  },
  {
    id: "beat-better",
    name: "Giant Slayer",
    description: "Beat a CPU team rated higher than yours",
    emoji: "🗡️",
    need: 1,
    have: (games) => count(games, (g) => won(g) && rated(g) && g.cpu_avg_rating > g.user_avg_rating),
  },

  // --- ACTIVITY ---
  {
    id: "play-3",
    name: "Active GM",
    description: "Play 3 games today",
    emoji: "🎮",
    need: 3,
    have: (games) => games.length,
  },
  {
    id: "play-5",
    name: "Hoops Addict",
    description: "Play 5 games today",
    emoji: "🏀",
    need: 5,
    have: (games) => games.length,
  },
  {
    id: "diff-pools",
    name: "Pool Hopper",
    description: "Play 3 different pools today",
    emoji: "🏊",
    need: 3,
    have: (games) => distinct(games, (g) => g.category !== null, pool),
  },

  // --- POOL TYPES ---
  {
    id: "legends-win",
    name: "Legend Status",
    description: `Win in ${POOL_GROUPS.legends.label}: ${poolGroupNames("legends")}`,
    emoji: "👑",
    need: 1,
    have: (games) => count(games, (g) => won(g) && inPoolGroup("legends", pool(g))),
  },
  {
    id: "decade-win",
    name: "Time Traveler",
    description: `Win in ${POOL_GROUPS.decades.label}: ${poolGroupNames("decades")}`,
    emoji: "⏰",
    need: 1,
    have: (games) => count(games, (g) => won(g) && inPoolGroup("decades", pool(g))),
  },
  {
    id: "modern-win",
    name: "Current Events",
    description: "Win in the Modern Day pool",
    emoji: "📱",
    need: 1,
    have: (games) => count(games, (g) => won(g) && inPoolGroup("modern", pool(g))),
  },
  {
    id: "team-legends-win",
    name: "Franchise Pride",
    description: `Win in ${POOL_GROUPS.teamLegends.label}: ${poolGroupNames("teamLegends", 3)}`,
    emoji: "🏟️",
    need: 1,
    have: (games) => count(games, (g) => won(g) && inPoolGroup("teamLegends", pool(g))),
  },
  {
    id: "jersey-win",
    name: "Number Game",
    description: `Win in ${POOL_GROUPS.jerseys.label}: ${poolGroupNames("jerseys")}`,
    emoji: "👕",
    need: 1,
    have: (games) => count(games, (g) => won(g) && inPoolGroup("jerseys", pool(g))),
  },
  {
    id: "analyst-win",
    name: "Expert Approved",
    description: `Win in ${POOL_GROUPS.analysts.label}: ${poolGroupNames("analysts", 3)}`,
    emoji: "📋",
    need: 1,
    have: (games) => count(games, (g) => won(g) && inPoolGroup("analysts", pool(g))),
  },
  {
    id: "awards-win",
    name: "Hardware",
    description: `Win in ${POOL_GROUPS.awards.label}: ${poolGroupNames("awards", 3)}`,
    emoji: "🏅",
    need: 1,
    have: (games) => count(games, (g) => won(g) && inPoolGroup("awards", pool(g))),
  },

  // --- HEAD-TO-HEAD ---
  {
    id: "pvp-win",
    name: "Rival Defeated",
    description: "Win an online game",
    emoji: "⚔️",
    need: 1,
    have: (games) => count(games, (g) => won(g) && isPvp(g)),
  },
  {
    id: "pvp-play",
    name: "Social Butterfly",
    description: "Play 2 online games today",
    emoji: "🦋",
    need: 2,
    have: (games) => count(games, isPvp),
  },
  // --- Added Nov 27, 2026 ---
  {
    id: "mode-win",
    name: "Plot Twist",
    description: "Win a game in any alternative mode",
    emoji: "✨",
    since: "2026-11-27",
    need: 1,
    have: (games) => count(games, (g) => won(g) && isAltMode(g)),
  },
  {
    id: "modes-2",
    name: "Mix It Up",
    description: "Play 2 different modes today (puzzles and group games count)",
    emoji: "🎲",
    since: "2026-11-27",
    need: 2,
    have: (games) => distinct(games, () => true, modeOf),
  },
  {
    id: "daily-win",
    name: "Daily Double",
    description: "Win today's Daily Draft",
    emoji: "📅",
    since: "2026-11-27",
    need: 1,
    have: (games) => count(games, (g) => won(g) && isDailyDraft(g)),
  },
  {
    id: "challenge-try",
    name: "Challenger",
    description: "Play the weekly challenge",
    emoji: "🏆",
    since: "2026-11-27",
    need: 1,
    have: (games) => count(games, (g) => !!g.challenge_week),
  },
  {
    id: "gentleman-sweep",
    name: "Gentleman's Sweep",
    description: "Win a series 4-1",
    emoji: "🤝",
    since: "2026-11-27",
    need: 1,
    have: (games) => count(games, (g) => series(g, "4-1")),
  },
  {
    id: "upset-5",
    name: "Bracket Buster",
    description: "Beat a team rated 5+ higher than yours",
    emoji: "💥",
    since: "2026-11-27",
    need: 1,
    have: (games) => count(games, (g) => won(g) && rated(g) && g.cpu_avg_rating - g.user_avg_rating >= 5),
  },
  {
    id: "team-88",
    name: "Contender",
    description: "Build an 88+ rated team",
    emoji: "💎",
    since: "2026-11-27",
    need: 88,
    unit: "rating",
    have: bestTeam,
  },
  {
    id: "win-2-modes",
    name: "Versatile",
    description: "Win in 2 different modes today",
    emoji: "🧠",
    since: "2026-11-27",
    need: 2,
    have: (games) => distinct(games, won, modeOf),
  },
  // --- Added Dec 8, 2026 ---
  {
    id: "puzzle-1",
    name: "Puzzle Time",
    description: "Play one of today's daily puzzles",
    emoji: "🧩",
    since: DEC_REWORK_FROM.day,
    need: 1,
    have: (games) => count(games, isPuzzle),
  },
  {
    id: "puzzles-2",
    name: "Puzzle Pair",
    description: "Play 2 different daily puzzles today",
    emoji: "🧠",
    since: DEC_REWORK_FROM.day,
    need: 2,
    have: (games) => distinct(games, isPuzzle, modeOf),
  },
  {
    id: "off-script-3",
    name: "Off Script",
    description: "Play 3 games outside Standard today: other modes, runs, puzzles or group games",
    emoji: "🎭",
    since: DEC_REWORK_FROM.day,
    need: 3,
    have: (games) => count(games, (g) => modeOf(g) !== "standard"),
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
export function checkMissions(
  missions: Mission[],
  plays: (MissionPlay | GameRecord)[],
): { mission: Mission; completed: boolean; progress: MissionProgress }[] {
  return missions.map((mission) => {
    const progress = mission.progress(plays);
    return { mission, completed: progress.have >= progress.need, progress };
  });
}

// ============================================================
// WEEKLY MISSIONS — harder, cumulative across the week
// ============================================================

const ALL_WEEKLY_MISSIONS: MissionDef[] = [
  // --- VOLUME ---
  {
    id: "w-win-10",
    name: "Grinder",
    description: "Win 10 games this week",
    emoji: "⚙️",
    need: 10,
    have: (games) => count(games, won),
  },
  {
    id: "w-win-15",
    name: "Franchise Mode",
    description: "Win 15 games this week",
    emoji: "🏢",
    need: 15,
    have: (games) => count(games, won),
  },
  {
    id: "w-play-20",
    name: "Marathon",
    description: "Play 20 games this week",
    emoji: "🏃",
    need: 20,
    have: (games) => games.length,
  },
  {
    id: "w-play-30",
    name: "Iron Man",
    description: "Play 30 games this week",
    emoji: "🦾",
    need: 30,
    have: (games) => games.length,
  },

  // --- CONSISTENCY ---
  {
    id: "w-daily-3",
    name: "Dedicated",
    description: "Play on 3 different days this week",
    emoji: "📅",
    need: 3,
    have: (games) => distinct(games, () => true, easternDay),
  },
  {
    id: "w-daily-5",
    name: "Committed",
    description: "Play on 5 different days this week",
    emoji: "📆",
    need: 5,
    have: (games) => distinct(games, () => true, easternDay),
  },
  {
    id: "w-daily-7",
    name: "No Days Off",
    description: "Play every day this week",
    emoji: "🗓️",
    need: 7,
    have: (games) => distinct(games, () => true, easternDay),
  },

  // --- DOMINANCE ---
  {
    id: "w-sweep-3",
    name: "Broom Closet",
    description: "Get 3 sweeps (4-0) this week",
    emoji: "🧹",
    need: 3,
    have: (games) => count(games, (g) => series(g, "4-0")),
  },
  {
    id: "w-win-streak-5",
    name: "Unstoppable",
    description: "Win 5 in a row this week",
    emoji: "💥",
    need: 5,
    have: bestRun,
  },
  {
    id: "w-game7-2",
    name: "Clutch Gene",
    description: "Win 2 Game 7s this week",
    emoji: "🦸",
    need: 2,
    have: (games) => count(games, (g) => series(g, "4-3")),
  },
  {
    // Retired: once reached, every loss after it could undo it.
    id: "w-win-rate-70",
    name: "Elite Record",
    description: "Win 70%+ of your games this week (min 10)",
    emoji: "📊",
    until: RETIRED_AFTER.week,
    need: 1,
    have: (games) => (games.length >= 10 && count(games, won) / games.length >= 0.7 ? 1 : 0),
  },

  // --- TEAM BUILDING ---
  {
    id: "w-team-88",
    name: "All-Star GM",
    description: "Build an 88+ rated team",
    emoji: "🌟",
    need: 88,
    unit: "rating",
    have: bestTeam,
  },
  {
    id: "w-team-92",
    name: "Dynasty Builder",
    description: "Build a 92+ rated team",
    emoji: "💎",
    need: 92,
    unit: "rating",
    have: bestTeam,
  },
  {
    id: "w-underdog-3",
    name: "Moneyball",
    description: "Win 3 games with teams rated under 78",
    emoji: "📉",
    need: 3,
    have: (games) => count(games, (g) => won(g) && rated(g) && g.user_avg_rating < 78),
  },
  {
    id: "w-giant-slayer",
    name: "Giant Slayer",
    description: "Beat 3 CPU teams rated higher than yours",
    emoji: "🗡️",
    need: 3,
    have: (games) => count(games, (g) => won(g) && rated(g) && g.cpu_avg_rating > g.user_avg_rating),
  },

  // --- VARIETY ---
  {
    id: "w-pools-5",
    name: "Explorer",
    description: "Play 5 different pools this week",
    emoji: "🗺️",
    need: 5,
    have: (games) => distinct(games, (g) => g.category !== null, pool),
  },
  {
    id: "w-pools-10",
    name: "World Tour",
    description: "Play 10 different pools this week",
    emoji: "🌍",
    need: 10,
    have: (games) => distinct(games, (g) => g.category !== null, pool),
  },
  {
    id: "w-legends",
    name: "Hall of Famer",
    description: `Win in 3 different teams' Legends pools: ${poolGroupNames("teamLegends", 3)}`,
    emoji: "🏛️",
    need: 3,
    have: (games) => distinct(games, (g) => won(g) && inPoolGroup("teamLegends", pool(g)), pool),
  },
  {
    id: "w-decades-3",
    name: "Time Machine",
    description: `Win in 3 different decade pools: ${poolGroupNames("decades")}`,
    emoji: "⏳",
    need: 3,
    have: (games) => distinct(games, (g) => won(g) && inPoolGroup("decades", pool(g)), pool),
  },
  {
    id: "w-awards-2",
    name: "Trophy Case",
    description: `Win in 2 different awards pools: ${poolGroupNames("awards", 3)}`,
    emoji: "🏆",
    need: 2,
    have: (games) => distinct(games, (g) => won(g) && inPoolGroup("awards", pool(g)), pool),
  },

  // --- HEAD-TO-HEAD ---
  {
    id: "w-pvp-5",
    name: "Competitor",
    description: "Play 5 online games this week",
    emoji: "⚔️",
    need: 5,
    have: (games) => count(games, isPvp),
  },
  {
    id: "w-pvp-win-3",
    name: "Online King",
    description: "Win 3 online games this week",
    emoji: "👑",
    need: 3,
    have: (games) => count(games, (g) => won(g) && isPvp(g)),
  },
  // --- Added for the week of Nov 30, 2026 ---
  {
    id: "w-modes-4",
    name: "Renaissance GM",
    description: "Play 4 different modes this week (puzzles and group games count)",
    emoji: "🗺️",
    since: "2026-W11-30",
    need: 4,
    have: (games) => distinct(games, () => true, modeOf),
  },
  {
    id: "w-mode-wins-5",
    name: "Twist Master",
    description: "Win 5 alternative-mode games this week",
    emoji: "✨",
    since: "2026-W11-30",
    need: 5,
    have: (games) => count(games, (g) => won(g) && isAltMode(g)),
  },
  {
    id: "w-daily-win-3",
    name: "Daily Regular",
    description: "Win the Daily Draft on 3 different days",
    emoji: "📆",
    since: "2026-W11-30",
    need: 3,
    have: (games) => distinct(games, (g) => won(g) && isDailyDraft(g), easternDay),
  },
  {
    id: "w-challenge-win",
    name: "Challenge Accepted",
    description: "Win a weekly challenge run",
    emoji: "🏆",
    since: "2026-W11-30",
    need: 1,
    have: (games) => count(games, (g) => won(g) && !!g.challenge_week),
  },
  {
    id: "w-gauntlet-5",
    name: "Gauntlet Runner",
    description: "Win 5 Gauntlet rounds this week",
    emoji: "🔥",
    since: "2026-W11-30",
    need: 5,
    have: (games) => count(games, (g) => won(g) && g.kind === "draft" && g.mode === "gauntlet"),
  },
  {
    id: "w-playoff-title",
    name: "Banner Season",
    description: "Win a Playoff Run title",
    emoji: "👑",
    since: "2026-W11-30",
    need: 1,
    have: (games) => count(games, (g) => won(g) && modeOf(g) === "playoff-run"),
  },
  {
    id: "w-pvp-10",
    name: "Ranked Grinder",
    description: "Play 10 online games this week",
    emoji: "⚔️",
    since: "2026-W11-30",
    need: 10,
    have: (games) => count(games, isPvp),
  },
  {
    id: "w-pools-wins-6",
    name: "Globetrotter",
    description: "Win in 6 different pools this week",
    emoji: "🌍",
    since: "2026-W11-30",
    need: 6,
    have: (games) => distinct(games, (g) => won(g) && g.category !== null, pool),
  },
  // --- Added for the week of Dec 14, 2026 ---
  {
    id: "w-puzzle-days-4",
    name: "Puzzle Week",
    description: "Play a daily puzzle on 4 different days",
    emoji: "🧩",
    since: DEC_REWORK_FROM.week,
    need: 4,
    have: (games) => distinct(games, isPuzzle, easternDay),
  },
  {
    id: "w-puzzle-wins-3",
    name: "Problem Solver",
    description: "Win 3 daily puzzles (Perfect Team, Power Golf or Rescue Job)",
    emoji: "🔓",
    since: DEC_REWORK_FROM.week,
    need: 3,
    have: (games) => count(games, (g) => won(g) && isPuzzle(g)),
  },
  {
    id: "w-group-1",
    name: "Group Chat",
    description: "Finish a group game: Playoff Run, Sealed List, Read the Room, Tag Team or The Cut",
    emoji: "👥",
    since: DEC_REWORK_FROM.week,
    need: 1,
    have: (games) => count(games, isGroupGame),
  },
  {
    id: "w-run-wins-5",
    name: "Road Warrior",
    description: "Win 5 games in solo runs (Gauntlet, Cinderella, Survivor)",
    emoji: "🛣️",
    since: DEC_REWORK_FROM.week,
    need: 5,
    have: (games) => count(games, (g) => won(g) && isSoloRun(g)),
  },
  {
    id: "w-mode-wins-3",
    name: "Jack of All Trades",
    description: "Win in 3 different modes this week",
    emoji: "🃏",
    since: DEC_REWORK_FROM.week,
    need: 3,
    have: (games) => distinct(games, won, modeOf),
  },
  {
    id: "w-bounce-3",
    name: "Resilient",
    description: "Win right after a loss 3 times this week",
    emoji: "🪃",
    since: DEC_REWORK_FROM.week,
    need: 3,
    have: bounceBacks,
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

const ALL_MONTHLY_MISSIONS: MissionDef[] = [
  {
    id: "m-win-40",
    name: "Forty Burger",
    description: "Win 40 games this month",
    emoji: "🏆",
    need: 40,
    have: (games) => count(games, won),
  },
  {
    id: "m-play-75",
    name: "Season Ticket",
    description: "Play 75 games this month",
    emoji: "🎮",
    need: 75,
    have: (games) => games.length,
  },
  {
    id: "m-days-20",
    name: "Regular Season",
    description: "Play on 20 different days this month",
    emoji: "🗓️",
    need: 20,
    have: (games) => distinct(games, () => true, easternDay),
  },
  {
    id: "m-modes-8",
    name: "Tour Guide",
    description: "Play 8 different modes this month (puzzles and group games count)",
    emoji: "🗺️",
    need: 8,
    have: (games) => distinct(games, () => true, modeOf),
  },
  {
    id: "m-daily-15",
    name: "Daily Devotee",
    description: "Play the Daily Draft on 15 different days",
    emoji: "📅",
    need: 15,
    have: (games) => distinct(games, isDailyDraft, easternDay),
  },
  {
    id: "m-challenge-weeks-4",
    name: "Every Challenge",
    description: "Play 4 different weekly challenges",
    emoji: "⭐",
    need: 4,
    have: (games) =>
      distinct(
        games,
        (g) => !!g.challenge_week,
        (g) => g.challenge_week,
      ),
  },
  {
    id: "m-sweeps-10",
    name: "Sweeping Changes",
    description: "Get 10 sweeps (4-0) this month",
    emoji: "🧹",
    need: 10,
    have: (games) => count(games, (g) => series(g, "4-0")),
  },
  {
    id: "m-pools-20",
    name: "Pool Collector",
    description: "Win in 20 different pools this month",
    emoji: "🏊",
    need: 20,
    have: (games) => distinct(games, (g) => won(g) && g.category !== null, pool),
  },
  {
    id: "m-pvp-wins-15",
    name: "Online Contender",
    description: "Win 15 online games this month",
    emoji: "⚔️",
    need: 15,
    have: (games) => count(games, (g) => won(g) && isPvp(g)),
  },
  // --- Added for January 2027 ---
  {
    id: "m-puzzles-20",
    name: "Puzzle Devotee",
    description: "Play 20 daily puzzles this month",
    emoji: "🧩",
    since: DEC_REWORK_FROM.month,
    need: 20,
    have: (games) => count(games, isPuzzle),
  },
  {
    id: "m-mode-wins-6",
    name: "Mode Collector",
    description: "Win in 6 different modes this month (puzzles and group games count)",
    emoji: "🎖️",
    since: DEC_REWORK_FROM.month,
    need: 6,
    have: (games) => distinct(games, won, modeOf),
  },
  {
    id: "m-groups-5",
    name: "Table for Eight",
    description: "Finish 5 group games this month",
    emoji: "👥",
    since: DEC_REWORK_FROM.month,
    need: 5,
    have: (games) => count(games, isGroupGame),
  },
  {
    id: "m-run-wins-15",
    name: "Long Haul",
    description: "Win 15 games in solo runs this month",
    emoji: "🛣️",
    since: DEC_REWORK_FROM.month,
    need: 15,
    have: (games) => count(games, (g) => won(g) && isSoloRun(g)),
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
 * whose `since` is after the period, or whose `until` is before it, are left
 * out, so adding to a pool or retiring from it never changes a day, week or
 * month that has already started.
 */
function draw(pool: MissionDef[], period: string, evenFrom: string): Mission[] {
  const eligible = pool.filter((m) => (!m.since || m.since <= period) && (!m.until || period <= m.until));
  const indices = period >= evenFrom ? evenShuffle(eligible.length, period) : legacyShuffle(eligible.length, period);
  return [eligible[indices[0]], eligible[indices[1]], eligible[indices[2]]].map(finish);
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

/** Every mission there is or was, daily, weekly and monthly (a check that each has an icon reads them all). */
export function allMissions(): readonly Pick<MissionDef, "id" | "name" | "emoji">[] {
  return [...ALL_MISSIONS, ...ALL_WEEKLY_MISSIONS, ...ALL_MONTHLY_MISSIONS];
}
