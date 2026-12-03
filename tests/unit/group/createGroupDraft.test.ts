// Starting a group draft (createGroupDraft, src/domain/pvp/groupDraft.ts): the
// shared pool (five players per GM), a seat per GM with the full budget and an
// empty roster, and a random waiver priority list. Must run inside the group's seed.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createGroupDraft } from "@/domain/pvp/groupDraft";
import { withSeed } from "@/domain/rng";
import { ROSTER_SIZE, STARTING_BUDGET, type CategoryId } from "@/domain/types";
import { members, PLAYERS, poolTooSmall } from "../../helpers/pvp";

const create = (seed: string, category: string, n: number) =>
  withSeed(seed, () => createGroupDraft(category as CategoryId, PLAYERS, members(n)));

// ── Happy ───────────────────────────────────────────────────────────

test("5 GMs start with a 25-player pool, a seat each in join order with the full budget and an empty roster", () => {
  const g = create("create-5", "hall-of-fame", 5);

  assert.equal(g.category, "hall-of-fame");
  assert.equal(g.pool.length, 25);
  assert.deepEqual(
    g.seats.map((s) => [s.userId, s.name, s.budget, s.roster.length, s.roster.every((r) => r === null)]),
    members(5).map((m) => [m.userId, m.name, STARTING_BUDGET, ROSTER_SIZE, true]),
  );
  assert.deepEqual([g.history, g.done], [[], false]);
});

test("the waiver priority list has every seat once", () => {
  const g = create("create-priority", "modern-day", 6);

  assert.deepEqual(
    [...g.priority].sort((a, b) => a - b),
    [0, 1, 2, 3, 4, 5],
  );
});

test("the priority order is drawn: across seeds, seat 0 isn't always on top", () => {
  const tops = ["p1", "p2", "p3", "p4", "p5", "p6"].map((s) => create(`create-top-${s}`, "modern-day", 4).priority[0]);

  assert.ok(new Set(tops).size > 1, `tops: ${tops}`);
});

test("the same seed makes the same draft (the server can rebuild it)", () => {
  assert.deepEqual(create("create-same", "all-decades", 4), create("create-same", "all-decades", 4));
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a game type too small for the group is refused: not enough players", () => {
  const { pool, seats } = poolTooSmall();
  assert.throws(() => create("create-small", pool, seats), {
    message: `Not enough players in this game type for ${seats} GMs.`,
  });
});

// ── Invalid input ───────────────────────────────────────────────────

test("an unknown game type is refused", () => {
  assert.throws(() => create("create-unknown", "no-such-pool", 3), /Not enough players/);
});
