import { MODE_CATALOG } from "@/domain/modes/catalog";
import { POOL_ORDER } from "@/domain/players/poolIndex.generated";
import { LEGENDS_POOLS, poolName } from "@/domain/players/pools";

/**
 * What each mission asks for and where it's done (src/domain/progression/missions): the pools that count for a
 * pool mission, named, and the page a tap on a mission opens, set up for it (a CPU game in one of those pools, the
 * mode, today's Daily Draft). A mission whose pools or modes the player has none of open says so instead.
 */

/** A set of pools a mission counts in, with the name the missions card gives it. */
export interface PoolGroup {
  /** "a Legends pool". */
  label: string;
  pools: readonly string[];
}

const where = (test: RegExp) => POOL_ORDER.filter((id) => test.test(id));

export const POOL_GROUPS = {
  /** The Legends mix and the six pools it's made of. */
  legends: { label: "a Legends pool", pools: ["legends", ...LEGENDS_POOLS] },
  decades: { label: "a decade pool", pools: where(/^\d{4}s-stars$/) },
  modern: { label: "the Modern Day pool", pools: ["modern-day"] },
  // Every team's Legends pool (not Fictional Legends: no team).
  teamLegends: {
    label: "a team's Legends pool",
    pools: where(/^[a-z0-9]+-legends$/).filter((id) => id !== "fictional-legends"),
  },
  jerseys: { label: "a jersey number pool", pools: where(/^jersey-\d+$/) },
  analysts: {
    label: "an analyst's list",
    pools: ["nick-wright-50", "simmons-pyramid", "espn-100", "ringer-top-40", "backpicks-goat", "hoopshype-25"],
  },
  awards: { label: "an awards pool", pools: ["mvps", "all-nba", "all-defense", "roty", "dpoy", "scoring-champs"] },
} satisfies Record<string, PoolGroup>;
export type PoolGroupId = keyof typeof POOL_GROUPS;

/** Whether a pool counts for a group's missions. */
export const inPoolGroup = (group: PoolGroupId, poolId: string): boolean =>
  (POOL_GROUPS[group].pools as readonly string[]).includes(poolId);

/** A short list of a group's pool names for a description: all of a few, the first few of many ("…"). */
export function poolGroupNames(group: PoolGroupId, most = 4): string {
  const names = POOL_GROUPS[group].pools.map(poolName);
  return names.length <= most ? names.join(", ") : `${names.slice(0, most).join(", ")}…`;
}

/** The kinds of mode a mission can ask for, by the catalog. */
const live = MODE_CATALOG.filter((m) => !m.soon && m.href.startsWith("/"));
export const MODE_SETS = {
  /** Any draft but Standard: the 1v1 modes and the solo runs. */
  alt: live.filter((m) => (m.kind === "1v1" && m.id !== "standard") || m.kind === "Solo").map((m) => m.id),
  solo: live.filter((m) => m.kind === "Solo").map((m) => m.id),
  group: live.filter((m) => m.kind === "Group" || m.id === "playoff-run").map((m) => m.id),
  puzzle: live.filter((m) => m.kind === "Puzzle").map((m) => m.id),
  gauntlet: ["gauntlet"],
  playoffRun: ["playoff-run"],
} satisfies Record<string, string[]>;
export type ModeSetId = keyof typeof MODE_SETS;

/** Where a mission is done. */
export type MissionGoal =
  | { kind: "cpu" }
  | { kind: "pools"; group: PoolGroupId }
  | { kind: "online" }
  | { kind: "modes"; set: ModeSetId }
  | { kind: "daily" }
  | { kind: "weekly" };

const CPU: MissionGoal = { kind: "cpu" };
const pools = (group: PoolGroupId): MissionGoal => ({ kind: "pools", group });
const modes = (set: ModeSetId): MissionGoal => ({ kind: "modes", set });

/** Each mission's goal by id; a mission not listed is done in any CPU game (wins, sweeps, team ratings). */
const GOALS: Record<string, MissionGoal> = {
  "legends-win": pools("legends"),
  "decade-win": pools("decades"),
  "modern-win": pools("modern"),
  "team-legends-win": pools("teamLegends"),
  "jersey-win": pools("jerseys"),
  "analyst-win": pools("analysts"),
  "awards-win": pools("awards"),
  "w-legends": pools("teamLegends"),
  "w-decades-3": pools("decades"),
  "w-awards-2": pools("awards"),
  "pvp-win": { kind: "online" },
  "pvp-play": { kind: "online" },
  "w-pvp-5": { kind: "online" },
  "w-pvp-win-3": { kind: "online" },
  "w-pvp-10": { kind: "online" },
  "m-pvp-wins-15": { kind: "online" },
  "mode-win": modes("alt"),
  "modes-2": modes("alt"),
  "win-2-modes": modes("alt"),
  "off-script-3": modes("alt"),
  "w-modes-4": modes("alt"),
  "w-mode-wins-5": modes("alt"),
  "w-mode-wins-3": modes("alt"),
  "m-modes-8": modes("alt"),
  "m-mode-wins-6": modes("alt"),
  "w-gauntlet-5": modes("gauntlet"),
  "w-playoff-title": modes("playoffRun"),
  "w-run-wins-5": modes("solo"),
  "m-run-wins-15": modes("solo"),
  "w-group-1": modes("group"),
  "m-groups-5": modes("group"),
  "puzzle-1": modes("puzzle"),
  "puzzles-2": modes("puzzle"),
  "w-puzzle-days-4": modes("puzzle"),
  "w-puzzle-wins-3": modes("puzzle"),
  "m-puzzles-20": modes("puzzle"),
  "daily-win": { kind: "daily" },
  "w-daily-win-3": { kind: "daily" },
  "m-daily-15": { kind: "daily" },
  "challenge-try": { kind: "weekly" },
  "w-challenge-win": { kind: "weekly" },
  "m-challenge-weeks-4": { kind: "weekly" },
};

export function missionGoal(id: string): MissionGoal {
  return GOALS[id] ?? CPU;
}

/** What the player has open, and today's Daily Draft and Weekly Challenge. */
export interface MissionContext {
  poolOpen: (poolId: string) => boolean;
  modeOpen: (modeId: string) => boolean;
  /** Today's Daily Draft ("2026-12-15"). */
  dailyDate: string;
  /** This week's Weekly Challenge ("2026-W12-14"). */
  challengeWeek: string;
}

/** Where a tap on a mission goes, or why it can't be done yet and where to unlock what it needs. */
export type MissionRoute = { href: string; blocked: null } | { href: null; blocked: string; unlockHref: string };

/** The page a mission is done on, set up for it, for this player. */
export function missionRoute(goal: MissionGoal, ctx: MissionContext): MissionRoute {
  switch (goal.kind) {
    case "cpu":
      return { href: "/draft?category=random", blocked: null };
    case "online":
      return { href: "/play/online", blocked: null };
    case "daily":
      return { href: `/draft?daily=${ctx.dailyDate}`, blocked: null };
    case "weekly":
      return { href: `/draft?challenge=${ctx.challengeWeek}`, blocked: null };
    case "pools": {
      const group = POOL_GROUPS[goal.group];
      const open = group.pools.find(ctx.poolOpen);
      return open
        ? { href: `/draft?category=${open}`, blocked: null }
        : { href: null, blocked: `You haven't unlocked ${group.label} yet.`, unlockHref: "/pools" };
    }
    case "modes": {
      const ids = MODE_SETS[goal.set];
      const open = ids.filter(ctx.modeOpen);
      if (open.length === 0) {
        return { href: null, blocked: "You haven't unlocked a mode for this yet.", unlockHref: "/play/cpu" };
      }
      // One mode: straight to it. A choice of many: the page to choose from.
      if (ids.length === 1 || goal.set === "puzzle" || goal.set === "solo" || goal.set === "group") {
        return { href: MODE_CATALOG.find((m) => m.id === open[0])!.href, blocked: null };
      }
      return { href: "/play/cpu", blocked: null };
    }
  }
}
