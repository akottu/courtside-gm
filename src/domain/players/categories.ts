import type { Category, CategoryId, Player } from "@/domain/types";
import { random } from "@/domain/rng";

export const CATEGORIES: Category[] = [
  {
    id: "hall-of-fame",
    name: "Hall of Famers",
    description: "Enshrined legends of the game, from every era.",
  },
  {
    id: "all-stars",
    name: "All-Stars",
    description: "Every player who made an All-Star team — the broadest talent pool.",
  },
  {
    id: "champions",
    name: "Champions",
    description: "Ring bearers only. Every player here has at least one title.",
  },
  {
    id: "nba-75",
    name: "NBA 75",
    description: "Members of the official NBA 75th Anniversary Team.",
  },
  {
    id: "international",
    name: "International Stars",
    description: "The best from outside the USA — the game is global.",
  },
  {
    id: "retired-jerseys",
    name: "Retired Jerseys",
    description: "Players whose numbers hang in the rafters.",
  },
  {
    id: "modern-day",
    name: "Modern Day",
    description: "Today's players, rated at their current ability.",
  },
  {
    id: "all-decades",
    name: "All Players",
    description: "The entire player pool — anyone, from any era.",
  },
];

/** Players dealt for a standard draft: two for each of the five spots. */
export const DRAFT_POOL_SIZE = 10;
const POSITIONS = ["PG", "SG", "SF", "PF", "C"] as const;
const MAX_PER_POSITION = 3;

/**
 * Known team names used by team-legend daily themes. When a pool's ID matches
 * one of these patterns, every player who played for that team wears its jersey.
 */
const TEAM_THEME_MAP: Record<string, string> = {
  "lakers-legends": "Lakers",
  "celtics-legends": "Celtics",
  "bulls-legends": "Bulls",
  "warriors-legends": "Warriors",
  "knicks-legends": "Knicks",
  "heat-legends": "Heat",
  "sixers-legends": "76ers",
  "rockets-legends": "Rockets",
  "suns-legends": "Suns",
  "mavs-legends": "Mavericks",
  "spurs-legends": "Spurs",
  "bucks-legends": "Bucks",
};

/**
 * A player as they appear in a given pool:
 *   1. Explicit poolJerseys override (e.g. KD → Thunder for 2010s Stars)
 *   2. Modern Day → current season jersey
 *   3. Team-legend daily themes → that team's jersey
 *   4. Default iconic jersey
 * Per-pool rating overrides (poolRatings) are always applied.
 */
export function asInPool(player: Player, categoryId: CategoryId | string): Player {
  // Own keys only: an id like "toString" names something on every object, not a pool.
  const own = <T>(map: Record<string, T> | undefined): T | undefined =>
    map && Object.hasOwn(map, categoryId) ? map[categoryId] : undefined;
  const poolRating = own(player.poolRatings);
  const ratingOverride = poolRating !== undefined ? { rating: poolRating } : {};

  // 1. Explicit per-pool jersey override
  const poolJersey = own(player.poolJerseys);
  if (poolJersey) {
    const { team, number } = poolJersey;
    return { ...player, ...ratingOverride, number, teams: [team, ...player.teams.filter((t) => t !== team)] };
  }

  // 2. Modern Day → current season jersey
  if (categoryId === "modern-day" && player.current) {
    const { team, number } = player.current;
    return { ...player, ...ratingOverride, number, teams: [team, ...player.teams.filter((t) => t !== team)] };
  }

  // 3. Team-legend daily themes → wear that team's jersey
  const themeTeam = own(TEAM_THEME_MAP);
  if (themeTeam && player.teams.includes(themeTeam)) {
    return { ...player, ...ratingOverride, teams: [themeTeam, ...player.teams.filter((t) => t !== themeTeam)] };
  }

  if (poolRating !== undefined) return { ...player, ...ratingOverride };
  return player;
}

export function shuffle<T>(arr: T[], stream = "pool"): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random(stream) * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Aims for ~2 players per position (never more than MAX_PER_POSITION) rather
// than a pure random draw, so a 10-player pool doesn't end up all guards.
function balancedPositionTargets(): Record<string, number> {
  const targets: Record<string, number> = Object.fromEntries(POSITIONS.map((p) => [p, 2]));
  // A couple of random +1/-1 shifts so the split isn't identical every game.
  const shifts = Math.floor(random("pool") * 3); // 0-2 shifts
  for (let i = 0; i < shifts; i++) {
    const donors = POSITIONS.filter((p) => targets[p] > 0);
    const receivers = POSITIONS.filter((p) => targets[p] < MAX_PER_POSITION);
    if (donors.length === 0 || receivers.length === 0) break;
    const donor = donors[Math.floor(random("pool") * donors.length)];
    const receiverPool = receivers.filter((p) => p !== donor);
    if (receiverPool.length === 0) continue;
    const receiver = receiverPool[Math.floor(random("pool") * receiverPool.length)];
    targets[donor] -= 1;
    targets[receiver] += 1;
  }
  return targets;
}

function drawBalanced(all: Player[]): Player[] {
  const pool = onePerPlayer(all);
  const byPosition: Record<string, Player[]> = Object.fromEntries(
    POSITIONS.map((p) => [p, shuffle(pool.filter((pl) => pl.positions[0] === p))]),
  );

  const targets = balancedPositionTargets();
  const result: Player[] = [];
  const counts: Record<string, number> = Object.fromEntries(POSITIONS.map((p) => [p, 0]));

  for (const pos of POSITIONS) {
    const take = byPosition[pos].splice(0, targets[pos]);
    result.push(...take);
    counts[pos] += take.length;
  }

  // Backfill if a position came up short (small pool) or targets left a gap,
  // respecting the max-per-position cap wherever possible.
  const leftovers = shuffle(POSITIONS.flatMap((pos) => byPosition[pos]));
  for (const candidate of leftovers) {
    if (result.length >= DRAFT_POOL_SIZE) break;
    if (counts[candidate.positions[0]] >= MAX_PER_POSITION) continue;
    result.push(candidate);
    counts[candidate.positions[0]] += 1;
  }
  // Last-resort fallback for very small category pools: ignore the cap.
  for (const candidate of leftovers) {
    if (result.length >= DRAFT_POOL_SIZE) break;
    if (result.includes(candidate)) continue;
    result.push(candidate);
  }

  return shuffle(result).slice(0, DRAFT_POOL_SIZE);
}

/**
 * One version of each player: a pool can list a player for several seasons
 * (the Dunk Contest has 2010 and 2011 Dwight Howard), but a draft never deals
 * the same person twice. Which version stays is drawn at random.
 */
export function onePerPlayer(pool: Player[]): Player[] {
  // No repeats (most pools): unchanged, drawing nothing, so seeded draws stay as they were.
  if (new Set(pool.map((p) => p.id)).size === pool.length) return pool;
  const seen = new Set<number>();
  const kept = new Set(shuffle(pool, "one-per-player").filter((p) => !seen.has(p.id) && Boolean(seen.add(p.id))));
  return pool.filter((p) => kept.has(p));
}

/** Draw 10 players from a pre-filtered pool, with position balancing (never the same player twice). */
export function drawFromPool(pool: Player[]): Player[] {
  return drawBalanced(pool);
}
