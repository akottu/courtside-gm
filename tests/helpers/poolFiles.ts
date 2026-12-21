import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { PoolEntry } from "@/domain/types";

/** What each season version won that season (src/content/seasonAwards.json), which build-pool-data adds to its entries. */
const SEASON_AWARDS = JSON.parse(readFileSync(join(process.cwd(), "src/content/seasonAwards.json"), "utf8")) as Record<
  string,
  Record<string, string[]>
>;

/**
 * A pool's entries as the game has them: its content file (src/content/pools/<id>.json), each season version
 * with what it won that season added, as scripts/data/build-pool-data.ts does.
 */
export function poolFile(id: string): PoolEntry[] {
  const entries = JSON.parse(
    readFileSync(join(process.cwd(), "src/content/pools", `${id}.json`), "utf8"),
  ) as PoolEntry[];
  return entries.map((e) => {
    const won = e.season ? SEASON_AWARDS[e.playerId]?.[e.season] : undefined;
    return won ? { ...e, seasonAccolades: won } : e;
  });
}
