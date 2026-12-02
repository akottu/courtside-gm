import { test } from "node:test";
import assert from "node:assert/strict";
import { chemistryBonuses, wouldCreateChemistry } from "@/domain/draft/chemistry";
import { allPoolIds, getPool } from "@/domain/players/pools";
import playersData from "@/content/players.json";
import type { Player, Roster } from "@/domain/types";

const entry = (player: Player) => ({ player, paid: 1, userBid: 1, cpuBid: 0 });

/** Two players from the same country who never shared a first team. */
function countrymen(pool: Player[]): [Player, Player] {
  for (const a of pool) {
    const b = pool.find((p) => p !== a && p.country === a.country && p.teams[0] !== a.teams[0]);
    if (a.country && b) return [a, b];
  }
  throw new Error("no countrymen in the pool");
}

test("players drawn from a pool keep their country", () => {
  // Players new with season versions have one when known (an American college); the rest are blank.
  const had = new Set((playersData as { id: number }[]).map((p) => p.id));
  for (const id of allPoolIds()) {
    for (const p of getPool(id)) if (had.has(p.id)) assert.ok(p.country, `${p.name} in ${id}`);
  }
});

test("countrymen drafted from the International pool get chemistry", () => {
  const pool = getPool("international");
  const [a, b] = countrymen(pool);
  const roster: Roster = [entry(a), entry(b), null, null, null];
  assert.deepEqual(chemistryBonuses(roster, "international"), [2, 2, 0, 0, 0]);
  // The CPU's bidding sees it too: the second countryman would join the first.
  assert.deepEqual(wouldCreateChemistry(b, [entry(a), null, null, null, null], "international"), {
    hasTeammate: true,
    teammateCount: 1,
  });
});

test("the same two players get no country chemistry outside the International pool", () => {
  const [a, b] = countrymen(getPool("international"));
  assert.deepEqual(chemistryBonuses([entry(a), entry(b), null, null, null], "all-stars"), [0, 0, 0, 0, 0]);
});
