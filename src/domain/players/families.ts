/**
 * Families: brothers, and fathers and sons, who both played in the NBA. Their pools are
 * drafted as package deals of real family pairs (Steph and Dell, Dell and Seth), never two
 * strangers. The groups come from scripts/data/season-ratings (hand_pools.py, with sources).
 */
import families from "@/content/families.json";

const GROUPS = families as Record<string, number[][]>;

/** The pools drafted in family pairs. */
export const FAMILY_POOLS: ReadonlySet<string> = new Set(Object.keys(GROUPS));

export const isFamilyPool = (poolId: string): boolean => FAMILY_POOLS.has(poolId);

/** Every pair of relatives in a family pool (three brothers make three pairs). */
export function familyPairs(poolId: string): [number, number][] {
  const out: [number, number][] = [];
  for (const group of GROUPS[poolId] ?? []) {
    for (let i = 0; i < group.length; i++) for (let j = i + 1; j < group.length; j++) out.push([group[i], group[j]]);
  }
  return out;
}
