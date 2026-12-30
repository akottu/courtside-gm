/**
 * Action: a player pool's lean is read from its players (src/domain/progression/weeklyFeatures poolLean): a pool
 * mostly from one or two teams, or missing a position, can't count for Franchise loyalists or Out of position.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { getPoolEntries } from "@/domain/players/pools";
import { poolLean } from "@/domain/progression/weeklyFeatures";

const POS = ["PG", "SG", "SF", "PF", "C"];
/** `n` players, each from a different team, the five positions in turn. */
const spread = (n: number) => Array.from({ length: n }, (_, i) => ({ team: `T${i}`, positions: [POS[i % 5]] }));

// ── Happy path ────────────────────────────────────────────────────────────────

test("a team's legends, a two-team rivalry and a position-only pool lean the way they're built", () => {
  assert.deepEqual(poolLean(getPoolEntries("bulls-legends")), { oneTeam: true, onePosition: false });
  assert.deepEqual(poolLean(getPoolEntries("lakers-vs-celtics")), { oneTeam: true, onePosition: false });
  assert.deepEqual(poolLean(getPoolEntries("c-only")), { oneTeam: false, onePosition: true });
  assert.deepEqual(poolLean(getPoolEntries("guards-only")), { oneTeam: false, onePosition: true });
});

test("half the pool from its two biggest teams leans on them; just under half doesn't", () => {
  const pool = spread(20);
  const half = pool.map((e, i) => ({ ...e, team: i < 6 ? "A" : i < 10 ? "B" : e.team }));
  const under = pool.map((e, i) => ({ ...e, team: i < 6 ? "A" : i < 9 ? "B" : e.team }));
  assert.equal(poolLean(half).oneTeam, true);
  assert.equal(poolLean(under).oneTeam, false);
});

test("a position fewer than 5% can play makes the pool lean; exactly 5% doesn't", () => {
  // 20 players, one of them the only center: 5%. Without him, none.
  const pool = spread(20).map((e, i) => ({ ...e, positions: i === 4 ? ["C"] : [POS[i % 4]] }));
  assert.equal(poolLean(pool).onePosition, false);
  assert.equal(
    poolLean([...pool, ...spread(1).map((e) => ({ ...e, team: "X", positions: ["PG"] }))]).onePosition,
    true,
  );
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("a wide pool (the Hall of Fame) leans on nothing", () => {
  assert.deepEqual(poolLean(getPoolEntries("hall-of-fame")), { oneTeam: false, onePosition: false });
});

test("a player listed at a position twice counts once toward it", () => {
  const pool = spread(40).map((e, i) =>
    i === 0 ? { ...e, positions: ["C", "C"] } : { ...e, positions: [POS[i % 4]] },
  );
  // One center in 40 (2.5%), however many times he's listed.
  assert.equal(poolLean(pool).onePosition, true);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("an empty pool leans on nothing", () => {
  assert.deepEqual(poolLean([]), { oneTeam: false, onePosition: false });
});
