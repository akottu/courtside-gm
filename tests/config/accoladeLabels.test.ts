/**
 * Configuration: each NBA award has one label everywhere a player's accolades are written (the pools and
 * players.json), so cards read the same and anything that reads accolades (pool unlocks, the coming Locker Room
 * bonuses) can match one label. Not behavior tests.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import playersData from "@/content/players.json";
import { allPoolIds, getPool } from "@/domain/players/pools";
import type { Player } from "@/domain/types";

/** Other ways an award has been written, and the one label it has now. */
const OLD_LABELS: { pattern: RegExp; label: string }[] = [
  { pattern: /^(\d+x )?(ROY( \d{4})?|Rookie of the Year \d{4})$/, label: "Rookie of the Year" },
  { pattern: /^(\d+x )?(6MOY|6th Man of the Year|6th Man Award|Sixth Man)$/, label: "Sixth Man of the Year" },
  { pattern: /^(\d+x )?(MIP|Most Improved Player)$/, label: "Most Improved" },
  { pattern: /^(\d+x )?Defensive POY$/, label: "DPOY" },
  { pattern: /^(\d+x )?(All-Defensive|All-Defensive Team)$/, label: "All-Defense" },
];

function oldLabels(players: readonly Pick<Player, "name" | "accolades">[], where: string): string[] {
  return players.flatMap((p) =>
    p.accolades.flatMap((a) => {
      const old = OLD_LABELS.find((o) => o.pattern.test(a));
      return old ? [`${where}: ${p.name} has "${a}" (should be "${old.label}")`] : [];
    }),
  );
}

test("config: every pool writes each award with its one label", () => {
  const found = allPoolIds().flatMap((id) => oldLabels(getPool(id), id));
  assert.deepEqual(found, []);
});

test("config: players.json writes each award with its one label", () => {
  assert.deepEqual(oldLabels(playersData as Player[], "players.json"), []);
});

test("config: the check catches an old label (it isn't passing by matching nothing)", () => {
  const sample = [{ name: "Test", accolades: ["2x 6MOY", "ROY 1991", "Defensive POY", "DPOY", "Rookie of the Year"] }];
  assert.equal(oldLabels(sample, "sample").length, 3);
});
