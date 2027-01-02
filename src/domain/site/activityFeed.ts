/**
 * The admin Recent activity page (/admin/activity): every game played, newest
 * first, from real users, the site's AI GMs and the admins: drafts saved as
 * games rows, the daily puzzles (each in its own table), finished group
 * games (group_matches, a row per person in it) and Franchise signings
 * (franchise_lots, a row per player claimed).
 */
import { DIFFICULTY_LABELS } from "@/domain/cpu/cpu";
import { MODE_CATALOG } from "@/domain/modes/catalog";
import { GAME_MODES } from "@/domain/modes/modes";
import { dailyTheme } from "@/domain/progression/dailyThemes";
import { CPU_GAME, HEAD_TO_HEAD_MODES, isCpuGame, isHeadToHead } from "@/domain/modes/storedModes";

export const ACTIVITY_PAGE_SIZE = 50;

/**
 * Names for the ids games rows are saved under that aren't a mode's own id
 * (games.mode). Every other id is a mode in the catalog, named from there.
 */
const SAVED_ONLY_NAMES: Record<string, string> = {
  cpu: "Standard",
  // A head-to-head game whose match couldn't be found (the feed shows the match's mode when it can).
  pvp_async: "Head to Head",
  pvp_live: "Head to Head",
};

/** An id as a name, when nothing names it: "some-mode" → "Some Mode". */
const titleCase = (id: string) =>
  id
    .split(/[-_]/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ");

/** The Franchise: not a catalog mode; its plays are the players claimed off the board (franchise_lots). */
export const FRANCHISE = "franchise";

/** A group game's mode (group_matches.mode) as the feed shows it: "group:<mode>". */
export const groupActivityMode = (mode: string) => `group:${mode}`;

/** The name of a mode as the feed carries it: a saved games mode, a catalog mode or a group game's. */
export function savedModeName(mode: string): string {
  if (Object.hasOwn(SAVED_ONLY_NAMES, mode)) return SAVED_ONLY_NAMES[mode];
  if (mode === FRANCHISE) return "Franchise";
  if (mode.startsWith("group:")) {
    const group = mode.slice("group:".length);
    if (group === "gauntlet") return "The Cut";
    if (group === "playoff-run") return "Playoff Run (group)";
    return savedModeName(group);
  }
  // The catalog, then modes no longer on it (still in GAME_MODES), then the id written out.
  return (
    MODE_CATALOG.find((m) => m.id === mode)?.name ?? GAME_MODES.find((m) => m.id === mode)?.name ?? titleCase(mode)
  );
}

/** The daily puzzles, each kept in its own table (not games rows). */
export const PUZZLE_SOURCES = ["perfect-team", "higher-lower", "beat-the-number", "rescue-job"] as const;
export type PuzzleSource = (typeof PUZZLE_SOURCES)[number];

/**
 * Catalog modes played as a group game (group_matches), by their group mode.
 * Playoff Run is both: against CPUs it saves games rows, with friends it's a group.
 */
const GROUP_MODES: Record<string, string> = {
  "group-gauntlet": "gauntlet",
  "sealed-list": "sealed-list",
  "read-the-room": "read-the-room",
  "tag-team": "tag-team",
  "playoff-run": "playoff-run",
};
/** Catalog modes that save no games rows at all. */
const NO_GAMES_ROWS = new Set<string>([
  ...PUZZLE_SOURCES,
  "group-gauntlet",
  "sealed-list",
  "read-the-room",
  "tag-team",
]);

/** The mode filter: everything, one group of modes, or one mode (a catalog id or a saved games id). */
export type ModeFilter = "all" | "vs-cpu" | "h2h" | "alt" | "puzzles" | "groups" | typeof FRANCHISE | string;

const H2H = [...HEAD_TO_HEAD_MODES];

/** The groups of modes the filter offers, in order. */
export const MODE_GROUPS: { id: ModeFilter; label: string }[] = [
  { id: "all", label: "All modes" },
  { id: "vs-cpu", label: "Standard vs CPU" },
  { id: "h2h", label: "Head to head" },
  { id: "alt", label: "Other drafts (solo runs, alternative modes)" },
  { id: "puzzles", label: "Daily puzzles" },
  { id: "groups", label: "Group games" },
  { id: FRANCHISE, label: "Franchise (players signed)" },
];

/** Where the feed reads a filter's plays from. */
export interface ActivitySources {
  /** games rows: every mode (null), only these modes, every mode but these, or none. */
  games: null | { in: string[] } | { notIn: string[] } | "none";
  /** The puzzle tables to read. */
  puzzles: PuzzleSource[];
  /** Finished group games: every mode (null), these group modes, or none ([]). */
  groups: string[] | null;
  /** Franchise signings. */
  franchise: boolean;
}

const NONE: ActivitySources = { games: "none", puzzles: [], groups: [], franchise: false };

/**
 * Where a filter's plays are stored, or null for a filter that isn't one.
 * A mode added to the catalog later saves games rows under its own id unless
 * it's listed above as a puzzle or group game, so the feed shows it without a change here.
 */
export function sourcesFor(filter: ModeFilter): ActivitySources | null {
  if (filter === "all") return { games: null, puzzles: [...PUZZLE_SOURCES], groups: null, franchise: true };
  if (filter === FRANCHISE) return { ...NONE, franchise: true };
  if (filter === "vs-cpu") return { ...NONE, games: { in: ["cpu"] } };
  if (filter === "h2h") return { ...NONE, games: { in: H2H } };
  if (filter === "alt") return { ...NONE, games: { notIn: [CPU_GAME, ...H2H] } };
  if (filter === "puzzles") return { ...NONE, puzzles: [...PUZZLE_SOURCES] };
  if (filter === "groups") return { ...NONE, groups: null };
  if (Object.hasOwn(SAVED_ONLY_NAMES, filter)) return { ...NONE, games: { in: [filter] } };
  if (filter === "standard") return { ...NONE, games: { in: [CPU_GAME, ...H2H] } };
  const mode = MODE_CATALOG.find((m) => m.id === filter);
  if (!mode) return null;
  return {
    games: NO_GAMES_ROWS.has(mode.id) ? "none" : { in: [mode.id] },
    puzzles: (PUZZLE_SOURCES as readonly string[]).includes(mode.id) ? [mode.id as PuzzleSource] : [],
    groups: Object.hasOwn(GROUP_MODES, mode.id) ? [GROUP_MODES[mode.id]] : [],
    franchise: false,
  };
}

/** One mode on its own in the filter: every mode in the catalog, in its order. */
export const SINGLE_MODE_FILTERS: { id: string; label: string }[] = MODE_CATALOG.map((m) => ({
  id: m.id,
  label: m.name,
}));

export const isModeFilter = (v: string): v is ModeFilter => sourcesFor(v) !== null;

export type ActivityWho = "person" | "ai" | "admin";

export interface ActivityGame {
  /** Unique across the feed (a puzzle or group play's id says which table it's from). */
  id: string;
  at: string;
  userId: string;
  name: string;
  /** profiles.avatar_url (picture plus style). */
  avatar: string | null;
  who: ActivityWho;
  /** A saved games mode, a catalog mode (the puzzles) or a group game's ("group:<mode>"): savedModeName names it. */
  mode: string;
  /** The player pool, when the play had one. */
  pool: string | null;
  /** Another GM's name, a CPU level, "CPU", or for a group game who else was in it; null for a puzzle. */
  opponent: string | null;
  /** Won or lost; null when the play has no winner (a Higher or Lower run, a drawn puzzle). */
  won: boolean | null;
  /** The result in short: "4-2", "streak 12", "2nd of 8". */
  score: string;
  teamRating: number | null;
  oppRating: number | null;
  ratingChange: number | null;
  weekly: boolean;
  /** That day's Daily Draft, or a daily puzzle. */
  daily: boolean;
  /** One more line of what happened ("$18, par $20"), when there's something to say. */
  detail: string | null;
  /** Where the play opens (a saved game, a group), if anywhere. */
  href: string | null;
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

/** A finished head-to-head match, as far as the feed needs it to name a game's mode. */
export interface MatchForFeed {
  host_id: string;
  guest_id: string | null;
  category: string;
  /** null on matches from before modes: Standard. */
  mode: string | null;
  last_move_at: string;
}

/** How far a head-to-head game's saved time can be from its match's last move and still be that match. */
const MATCH_SLACK_MS = 10 * 60_000;

/**
 * The mode a head-to-head games row was played in (games rows save them all
 * as "pvp_async"): the finished match with this player in it, on this pool,
 * whose last move is nearest the game's time. "standard" for a match from
 * before modes; null when no match fits.
 */
export function matchModeOf(
  row: Pick<ActivityRowIn, "user_id" | "category" | "played_at">,
  matches: MatchForFeed[],
): string | null {
  const at = Date.parse(row.played_at);
  let best: MatchForFeed | null = null;
  let gap = Infinity;
  for (const m of matches) {
    if (m.category !== row.category || (m.host_id !== row.user_id && m.guest_id !== row.user_id)) continue;
    const g = Math.abs(Date.parse(m.last_move_at) - at);
    if (g <= MATCH_SLACK_MS && g < gap) {
      gap = g;
      best = m;
    }
  }
  return best ? (best.mode ?? "standard") : null;
}

export function opponentOf(row: Pick<ActivityRowIn, "mode" | "opponent_name" | "cpu_tier">): string {
  if (row.opponent_name) return row.opponent_name;
  if (isHeadToHead(row)) return "Another GM";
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
    detail: null,
    href: `/game/${row.id}`,
  };
}

/** A Standard game on its day's Daily Draft pool: the Daily Draft (src/data/homeLoaders loadDailyBoard). */
export function isDailyDraft(row: Pick<ActivityRowIn, "mode" | "category" | "played_at" | "challenge_week">): boolean {
  return isCpuGame(row) && !row.challenge_week && row.category === dailyTheme(new Date(row.played_at)).theme.id;
}

// ── Daily puzzles ────────────────────────────────────────────────────────────

/** A puzzle play as the server reads it, from whichever puzzle table. */
export type PuzzleRowIn =
  | {
      source: "perfect-team";
      user_id: string;
      puzzle_id: string;
      score: number;
      result: number;
      rating_change: number;
      created_at: string;
    }
  | { source: "higher-lower"; id: number | string; user_id: string; daily: boolean; streak: number; created_at: string }
  | {
      source: "beat-the-number";
      day: string;
      user_id: string;
      cost: number;
      won: boolean;
      series_result: string;
      par: number;
      created_at: string;
    }
  | {
      source: "rescue-job";
      day: string;
      user_id: string;
      won: boolean;
      series_result: string;
      team_score: number;
      cpu_score: number;
      created_at: string;
    };

const round1 = (x: number) => Math.round(Number(x) * 10) / 10;

/** A daily puzzle play in the feed. */
export function toPuzzleActivity(
  row: PuzzleRowIn,
  profile: { name: string; avatar: string | null } | undefined,
  who: ActivityWho,
): ActivityGame {
  const base = {
    at: row.created_at,
    userId: row.user_id,
    name: profile?.name ?? "Unknown GM",
    avatar: profile?.avatar ?? null,
    who,
    mode: row.source,
    pool: null,
    opponent: null,
    teamRating: null,
    oppRating: null,
    ratingChange: null,
    weekly: false,
    daily: true,
    href: null,
  };
  switch (row.source) {
    case "perfect-team": {
      // 'd~<day>' is a day's puzzle; '<pool>~<n>' a practice one from a pool.
      const [where, which] = row.puzzle_id.split("~");
      const daily = where === "d";
      return {
        ...base,
        id: `perfect-team:${row.user_id}:${row.puzzle_id}`,
        pool: daily ? null : where,
        won: row.result === 0.5 ? null : row.result === 1,
        score: `score ${round1(row.score).toFixed(1)}`,
        teamRating: round1(row.score),
        ratingChange: row.rating_change,
        daily,
        detail: daily ? `Daily puzzle, ${which}` : `Practice puzzle #${which}`,
      };
    }
    case "higher-lower":
      return {
        ...base,
        id: `higher-lower:${row.id}`,
        won: null,
        score: `streak ${row.streak}`,
        daily: row.daily,
        detail: row.daily ? "Daily run" : "Practice run",
      };
    case "beat-the-number":
      return {
        ...base,
        id: `beat-the-number:${row.day}:${row.user_id}`,
        won: row.won,
        score: scoreFor(row.series_result, row.won),
        detail: `$${row.cost} for the five, par $${row.par} · ${row.day}`,
      };
    case "rescue-job":
      return {
        ...base,
        id: `rescue-job:${row.day}:${row.user_id}`,
        won: row.won,
        score: scoreFor(row.series_result, row.won),
        teamRating: round1(row.team_score),
        oppRating: round1(row.cpu_score),
        detail: row.day,
      };
  }
}

// ── Group games ──────────────────────────────────────────────────────────────

/** A finished group game as the server reads it. */
export interface GroupRowIn {
  id: string;
  mode: string;
  category: string;
  /** When it finished (its last write). */
  last_move_at: string;
}

/** A seat in a finished group game. */
export interface GroupSeatIn {
  user_id: string;
  name: string;
  place: number | null;
  rating_change: number | null;
}

const ORDINAL = (n: number) => {
  const tens = n % 100;
  const suffix = tens >= 11 && tens <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${suffix}`;
};

/** One person's finish in a group game: the feed has a row for each person in it (CPU seats get none). */
export function toGroupActivity(
  group: GroupRowIn,
  seat: GroupSeatIn,
  field: number,
  profile: { name: string; avatar: string | null } | undefined,
  who: ActivityWho,
): ActivityGame {
  const tag = group.mode === "tag-team";
  return {
    id: `group:${group.id}:${seat.user_id}`,
    at: group.last_move_at,
    userId: seat.user_id,
    name: profile?.name ?? seat.name,
    avatar: profile?.avatar ?? null,
    who,
    mode: groupActivityMode(group.mode),
    pool: group.category,
    opponent: `${field - 1} other GM${field === 2 ? "" : "s"}`,
    won: seat.place === null ? null : seat.place === 1,
    score:
      seat.place === null
        ? "no place"
        : tag
          ? seat.place === 1
            ? "team won"
            : "team lost"
          : `${ORDINAL(seat.place)} of ${field}`,
    teamRating: null,
    oppRating: null,
    ratingChange: seat.rating_change,
    weekly: false,
    daily: false,
    detail: null,
    href: `/group/${group.id}`,
  };
}

// ── Franchise ────────────────────────────────────────────────────────────────

/**
 * A player claimed off the Franchise board, as the server reads it, with the
 * player already looked up (the pool data stays on the server).
 */
export interface FranchiseClaimIn {
  id: string;
  /** The GM who claimed him (franchise_lots.claimed_by). */
  user_id: string;
  claimed_at: string;
  /** "2026-12". */
  month: string;
  tier: string;
  price_paid: number;
  /** "2009 Kobe Bryant"; null when no pool has the player any more. */
  player: { label: string; rating: number } | null;
}

/** A Franchise signing in the feed: who signed whom, for how much. */
export function toFranchiseActivity(
  row: FranchiseClaimIn,
  profile: { name: string; avatar: string | null } | undefined,
  who: ActivityWho,
): ActivityGame {
  const signed = row.player ? `signed ${row.player.label} (${row.player.rating}, ${row.tier})` : `signed a ${row.tier}`;
  return {
    id: `franchise:${row.id}`,
    at: row.claimed_at,
    userId: row.user_id,
    name: profile?.name ?? "Unknown GM",
    avatar: profile?.avatar ?? null,
    who,
    mode: FRANCHISE,
    pool: null,
    opponent: null,
    won: null,
    score: `$${row.price_paid}`,
    teamRating: null,
    oppRating: null,
    ratingChange: null,
    weekly: false,
    daily: false,
    detail: `${signed} · ${row.month}`,
    href: "/franchise",
  };
}
