// Making a Connections puzzle (makeConnections, dailyConnectionsSeed;
// src/domain/modes/connections.ts): one pool from each family, four known
// players per pool who are in none of the other three, so there's one answer.
// Invalid input: n/a, the seed is any string and the pools are the shipped ones.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CONNECTION_FAMILIES,
  CONNECTION_GROUPS,
  CONNECTION_MIN_POOLS,
  dailyConnectionsSeed,
  GROUP_SIZE,
  makeConnections,
} from "@/domain/modes/connections";
import { playerDirectory, poolMembers } from "@/domain/modes/startingGrid";

const PUZZLES = Array.from({ length: 15 }, (_, i) =>
  makeConnections(dailyConnectionsSeed(`2027-02-${String(i + 1).padStart(2, "0")}`)),
);
const fame = new Map(playerDirectory().map((p) => [p.id, p.pools]));

// ── Happy ────────────────────────────────────────────────────────────

test("a day's puzzle is the same every time, and the next day's is different", () => {
  assert.deepEqual(makeConnections(dailyConnectionsSeed("2027-02-01")), PUZZLES[0]);
  assert.notDeepEqual(PUZZLES[1].groups, PUZZLES[0].groups);
});

test("four groups of four, one pool from each family, easiest first", () => {
  for (const p of PUZZLES) {
    assert.equal(p.groups.length, CONNECTION_GROUPS);
    p.groups.forEach((g, i) => {
      assert.equal(g.level, i);
      assert.ok(CONNECTION_FAMILIES[i].pools.includes(g.pool), `${g.pool} in family ${CONNECTION_FAMILIES[i].name}`);
      assert.equal(new Set(g.players).size, GROUP_SIZE);
    });
  }
});

test("every player is in his group's pool and none of the others: one answer", () => {
  for (const p of PUZZLES)
    for (const g of p.groups)
      for (const id of g.players) {
        assert.ok(poolMembers(g.pool).has(id));
        for (const other of p.groups.filter((o) => o !== g)) assert.ok(!poolMembers(other.pool).has(id));
      }
});

test("the sixteen are shown shuffled, each once, and all known names", () => {
  for (const p of PUZZLES) {
    const all = p.groups.flatMap((g) => g.players);
    assert.deepEqual([...p.order].sort(), [...all].sort());
    assert.ok(p.order.every((id) => (fame.get(id) ?? 0) >= CONNECTION_MIN_POOLS));
  }
  assert.ok(
    PUZZLES.some((p) => p.order.join() !== p.groups.flatMap((g) => g.players).join()),
    "not left in group order",
  );
});
