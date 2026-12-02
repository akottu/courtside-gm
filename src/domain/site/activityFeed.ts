/**
 * The admin Recent activity page (/admin/activity): every saved game, newest
 * first, from real users, the site's AI GMs and the admins.
 */
import { DIFFICULTY_LABELS } from "@/domain/cpu/cpu";
import { dailyTheme } from "@/domain/progression/dailyThemes";
import type { Audience } from "./analyticsReport";

export const ACTIVITY_PAGE_SIZE = 50;

/** Display names for the modes games are saved under (games.mode). */
export const SAVED_MODE_NAMES: Record<string, string> = {
  cpu: "Standard",
  pvp_async: "1v1 (async)",
  pvp_live: "1v1 (live)",
  blacktop: "Blacktop",
  "full-gm": "Full GM",
  gauntlet: "Gauntlet",
  "playoff-run": "Playoff Run",
  career: "Story Mode",
  mystery: "Mystery",
  deficit: "Deficit",
  nomination: "Nomination",
  "sunk-cost": "Sunk Cost",
  xfactor: "X-Factor",
  "second-price": "Second Price",
  "sealed-list": "Sealed List",
  "package-deal": "Package Deal",
  "falling-price": "Falling Price",
  downhill: "Downhill",
};

export const savedModeName = (mode: string) => SAVED_MODE_NAMES[mode] ?? mode;

/** The mode filter: everything, one group, or one saved mode. */
export type ModeFilter = "all" | "vs-cpu" | "h2h" | "alt" | string;

const H2H = ["pvp_async", "pvp_live"];

/** The saved modes a filter covers, or null for all of them. */
export function modesFor(filter: ModeFilter): string[] | null {
  if (filter === "all") return null;
  if (filter === "vs-cpu") return ["cpu"];
  if (filter === "h2h") return H2H;
  if (filter === "alt") return Object.keys(SAVED_MODE_NAMES).filter((m) => m !== "cpu" && !H2H.includes(m));
  return SAVED_MODE_NAMES[filter] ? [filter] : null;
}

export const isModeFilter = (v: string): v is ModeFilter =>
  v === "all" || v === "vs-cpu" || v === "h2h" || v === "alt" || v in SAVED_MODE_NAMES;

export type ActivityWho = "person" | "ai" | "admin";

export interface ActivityGame {
  id: string;
  at: string;
  userId: string;
  name: string;
  /** profiles.avatar_url (picture plus style). */
  avatar: string | null;
  who: ActivityWho;
  mode: string;
  pool: string;
  /** Another GM's name, a CPU level, or "CPU". */
  opponent: string;
  won: boolean;
  /** The series from this GM's side ("4-2" won, "2-4" lost). */
  score: string;
  teamRating: number;
  oppRating: number;
  ratingChange: number | null;
  weekly: boolean;
  /** That day's Daily Draft (not rated, like anyone's). */
  daily: boolean;
}

export interface ActivityPage {
  games: ActivityGame[];
  /** Pass back as `before` for the next page; null at the end. */
  next: string | null;
  /**
   * Today (Eastern) in the filter: game rows from real users and from AI GMs,
   * and drafts (a head-to-head game saves a row for each side but is one draft).
   */
  today: { people: number; ai: number; drafts: number };
}

/** A games row as the server reads it. */
export interface ActivityRowIn {
  id: string;
  played_at: string;
  user_id: string;
  mode: string;
  category: string;
  opponent_name: string | null;
  cpu_tier: string | null;
  series_result: string;
  user_won: boolean;
  user_avg_rating: number | string;
  cpu_avg_rating: number | string;
  /** The final team scores (chemistry in); older games saved only the averages. */
  user_final_rating?: number | string | null;
  cpu_final_rating?: number | string | null;
  rating_change: number | null;
  challenge_week: string | null;
}

/** The series score from the GM's side. Saved results put the winner's wins first. */
export function scoreFor(seriesResult: string, won: boolean): string {
  const [a, b] = seriesResult.split("-").map(Number);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return seriesResult;
  const hi = Math.max(a, b);
  const lo = Math.min(a, b);
  return won ? `${hi}-${lo}` : `${lo}-${hi}`;
}

export function opponentOf(row: Pick<ActivityRowIn, "mode" | "opponent_name" | "cpu_tier">): string {
  if (row.opponent_name) return row.opponent_name;
  if (H2H.includes(row.mode)) return "Another GM";
  if (row.cpu_tier) return `CPU (${DIFFICULTY_LABELS[row.cpu_tier] ?? row.cpu_tier})`;
  return "CPU";
}

export function toActivityGame(
  row: ActivityRowIn,
  profile: { name: string; avatar: string | null } | undefined,
  who: ActivityWho,
): ActivityGame {
  return {
    id: row.id,
    at: row.played_at,
    userId: row.user_id,
    name: profile?.name ?? "Unknown GM",
    avatar: profile?.avatar ?? null,
    who,
    mode: row.mode,
    pool: row.category,
    opponent: opponentOf(row),
    won: row.user_won,
    score: scoreFor(row.series_result, row.user_won),
    teamRating: Math.round(Number(row.user_final_rating ?? row.user_avg_rating) * 10) / 10,
    oppRating: Math.round(Number(row.cpu_final_rating ?? row.cpu_avg_rating) * 10) / 10,
    ratingChange: row.rating_change,
    weekly: Boolean(row.challenge_week),
    daily: isDailyDraft(row),
  };
}

/** A Standard game on its day's Daily Draft pool: the Daily Draft (src/data/homeLoaders loadDailyBoard). */
export function isDailyDraft(row: Pick<ActivityRowIn, "mode" | "category" | "played_at" | "challenge_week">): boolean {
  return row.mode === "cpu" && !row.challenge_week && row.category === dailyTheme(new Date(row.played_at)).theme.id;
}

/** Whether an audience filter shows a GM. Admins count with real users. */
export const audienceShows = (who: Audience, w: ActivityWho) =>
  who === "all" || (who === "ai" ? w === "ai" : w !== "ai");
