/**
 * Connections: 16 players, four hidden groups of four. Each group is a pool
 * (a team's legends, an honor, a jersey number, a kind of player); pick four
 * you think share one and submit. Four mistakes and it's over.
 *
 * Every player shown is in his group's pool and none of the other three, so
 * each puzzle has exactly one answer. A day's puzzle is the same for everyone.
 */
import { POOL_GROUPS } from "@/domain/players/poolGroups";
import { allPoolIds } from "@/domain/players/pools";
import { random, withSeed } from "@/domain/rng";
import { playerDirectory, poolMembers } from "./startingGrid";

export const CONNECTION_GROUPS = 4;
export const GROUP_SIZE = 4;
export const CONNECTION_MISTAKES = 4;
/** Players shown are in at least this many pools: known names, not deep cuts. */
export const CONNECTION_MIN_POOLS = 6;

/** Where each group's pool comes from, easiest first: one group from each. */
export const CONNECTION_FAMILIES: { name: string; pools: string[] }[] = [
  {
    name: "team",
    pools: (POOL_GROUPS.find((g) => g.label === "Teams")?.pools ?? []).filter((p) => p.endsWith("-legends")),
  },
  { name: "era", pools: POOL_GROUPS.find((g) => g.label === "Eras")?.pools ?? [] },
  { name: "honor", pools: POOL_GROUPS.find((g) => g.label === "Honors")?.pools ?? [] },
  {
    name: "kind",
    pools: [
      ...(POOL_GROUPS.find((g) => g.label === "Featured")?.pools ?? []).filter(
        (p) => !["modern-day", "legends", "all-decades", "fan-favorites"].includes(p),
      ),
      ...allPoolIds().filter((p) => p.startsWith("jersey-")),
    ],
  },
];

export interface ConnectionGroup {
  pool: string;
  /** 0 easiest (a team) to 3 hardest (a kind of player or a jersey number). */
  level: number;
  players: number[];
}

export interface Connections {
  seed: string;
  groups: ConnectionGroup[];
  /** All sixteen, in the shuffled order they're shown. */
  order: number[];
}

const fame = () => new Map(playerDirectory().map((p) => [p.id, p.pools]));

/**
 * The puzzle for a seed: one pool from each family, and four known players
 * from each pool who are in none of the other three.
 */
export function makeConnections(seed: string): Connections {
  const known = fame();
  return withSeed(seed, () => {
    const pickOne = <T>(from: T[]) => from[Math.floor(random("connections") * from.length)];
    for (let attempt = 0; attempt < 500; attempt++) {
      const pools = CONNECTION_FAMILIES.map((f) => pickOne(f.pools));
      if (new Set(pools).size < CONNECTION_GROUPS) continue;
      const groups: ConnectionGroup[] = [];
      for (let level = 0; level < CONNECTION_GROUPS; level++) {
        const others = pools.filter((_, i) => i !== level).map(poolMembers);
        const only = Array.from(poolMembers(pools[level])).filter(
          (id) => (known.get(id) ?? 0) >= CONNECTION_MIN_POOLS && others.every((o) => !o.has(id)),
        );
        if (only.length < GROUP_SIZE) break;
        const players: number[] = [];
        while (players.length < GROUP_SIZE) {
          const id = pickOne(only);
          if (!players.includes(id)) players.push(id);
        }
        groups.push({ pool: pools[level], level, players });
      }
      if (groups.length < CONNECTION_GROUPS) continue;
      const order = groups.flatMap((g) => g.players);
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(random("connections") * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      return { seed, groups, order };
    }
    throw new Error(`No connections puzzle fits for ${seed}`);
  });
}

export const dailyConnectionsSeed = (day: string) => `connections-${day}`;

export type GuessVerdict = { right: true; group: ConnectionGroup } | { right: false; oneAway: boolean };

/** Whether four players are one group; if not, whether three of them are. */
export function judgeGuess(puzzle: Connections, picks: number[]): GuessVerdict {
  for (const g of puzzle.groups) {
    const inGroup = picks.filter((id) => g.players.includes(id)).length;
    if (inGroup === GROUP_SIZE && picks.length === GROUP_SIZE) return { right: true, group: g };
  }
  const best = Math.max(...puzzle.groups.map((g) => picks.filter((id) => g.players.includes(id)).length));
  return { right: false, oneAway: best === GROUP_SIZE - 1 };
}

/**
 * Plays guesses in order: a right one solves its group, a wrong one is a
 * mistake. A guess with a solved player or one not in the puzzle, a repeat of
 * an earlier wrong guess, or anything but four different players doesn't count. Stops once solved or out of mistakes.
 */
export function playConnections(
  puzzle: Connections,
  guesses: number[][],
): { solved: ConnectionGroup[]; mistakes: number; over: boolean; won: boolean; tries: number[][] } {
  const solved: ConnectionGroup[] = [];
  const tries: number[][] = [];
  const wrongs = new Set<string>();
  let mistakes = 0;
  for (const picks of guesses) {
    if (solved.length === CONNECTION_GROUPS || mistakes >= CONNECTION_MISTAKES) break;
    const key = [...picks].sort((a, b) => a - b).join(",");
    if (new Set(picks).size !== GROUP_SIZE || picks.length !== GROUP_SIZE || wrongs.has(key)) continue;
    if (picks.some((id) => solved.some((g) => g.players.includes(id)))) continue;
    if (picks.some((id) => !puzzle.order.includes(id))) continue;
    tries.push(picks);
    const v = judgeGuess(puzzle, picks);
    if (v.right) solved.push(v.group);
    else {
      mistakes++;
      wrongs.add(key);
    }
  }
  const won = solved.length === CONNECTION_GROUPS;
  return { solved, mistakes, over: won || mistakes >= CONNECTION_MISTAKES, won, tries };
}

const LEVEL_SQUARES = ["🟨", "🟩", "🟦", "🟪"];

/** A share line: a row of colored squares per guess, by which group each player was in. */
export function connectionsShare(puzzle: Connections, tries: number[][], day: string | null): string {
  const levelOf = (id: number) => puzzle.groups.find((g) => g.players.includes(id))?.level ?? 0;
  const rows = tries.map((t) => t.map((id) => LEVEL_SQUARES[levelOf(id)]).join("")).join("\n");
  return `Courtside GM · Connections${day ? ` · ${day}` : ""}\n${rows}`;
}
