/**
 * The public pool pages (/pools, /pools/[id]): every real-NBA pool in the
 * pool browser's groups, with its players. Movie and fictional pools are left
 * out (their characters aren't ours to list).
 */
import { isValidPoolId, playerCount, poolVersions } from "./pools";
import { POOL_GROUPS } from "./poolGroups";
import { getPoolCondition, getPoolCost, poolDisplayInfo } from "@/domain/progression/poolUnlocks";
import type { Player } from "@/domain/types";
import { COINS } from "@/domain/progression/coins";

const SKIP_POOLS = new Set([
  "space-jam",
  "space-jam-2",
  "uncle-drew",
  "like-mike",
  "hustle",
  "blue-chips",
  "fictional-legends",
  "rappers",
]);

export interface PoolPage {
  id: string;
  name: string;
  description: string;
  group: string;
  /** Every version of every player, best first ("2023 Jokic" and "2025 Jokic" are two). */
  players: Player[];
  /** How many different players that is. */
  playerCount: number;
  /** Free to play from the start, or how it unlocks. */
  unlock: { free: true } | { free: false; how: string };
}

function realOnly(players: Player[]): boolean {
  return players.length > 0 && players.every((p) => p.id < 90000);
}

export function poolPages(): PoolPage[] {
  const out: PoolPage[] = [];
  const seen = new Set<string>();
  for (const g of POOL_GROUPS) {
    for (const id of g.pools) {
      if (SKIP_POOLS.has(id) || seen.has(id) || !isValidPoolId(id)) continue;
      const players = poolVersions(id);
      if (!realOnly(players)) continue;
      seen.add(id);
      const info = poolDisplayInfo(id);
      const cond = getPoolCondition(id);
      const cost = getPoolCost(id);
      const free = !cond || (!cond.winsRequired && !cond.checkWin && cost === 0);
      // Coin-only pools say what they cost; the rest say what to win first.
      const how = !cond
        ? ""
        : !cond.winsRequired && !cond.checkWin
          ? `${cost} coins in the shop (new GMs start with ${COINS.STARTING_BALANCE})`
          : `${cond.description}${cost > 0 ? `, then ${cost} coins` : ""}`;
      out.push({
        id,
        name: info.name,
        description: info.description ?? `NBA players from the ${info.name} pool.`,
        group: g.label,
        players,
        playerCount: playerCount(players),
        unlock: free ? { free: true } : { free: false, how },
      });
    }
  }
  return out;
}

export function poolPage(id: string): PoolPage | null {
  return poolPages().find((p) => p.id === id) ?? null;
}
