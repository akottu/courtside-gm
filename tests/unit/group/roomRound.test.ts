// Read the Room, one player at a time (resolveGroupRound on a "median" draft,
// src/domain/pvp/groupDraft.ts): the player up goes to the middle of the bids
// made, and a GM with $0 left sits out (marked `broke`) while anyone else can
// still pay, so their forced $0 isn't the middle bid. When nobody left can
// pay, the players still go out at $0.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createGroupDraft,
  groupCurrentPlayer,
  resolveGroupRound,
  startGroupRounds,
  type GroupAction,
  type GroupState,
} from "@/domain/pvp/groupDraft";
import { getPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";
import { members } from "../../helpers/pvp";

const POOL = "modern-day";
const room = (seed: string, n: number, median = true) =>
  withSeed(seed, () =>
    startGroupRounds(createGroupDraft(POOL, getPool(POOL), members(n), median ? "median" : undefined)),
  );
/** `state` with these seats' money set. */
const withBudgets = (state: GroupState, budgets: Record<number, number>): GroupState => ({
  ...state,
  seats: state.seats.map((s, i) => (i in budgets ? { ...s, budget: budgets[i] } : s)),
});
const bids = (amounts: Record<number, number>): Record<number, GroupAction> =>
  Object.fromEntries(Object.entries(amounts).map(([seat, amount]) => [seat, { passed: false, amount }]));

// ── Happy ────────────────────────────────────────────────────────────

test("a broke GM sits out: the middle of the others' bids wins, not a middle pulled down by their $0", () => {
  // Seat 0 has $0; the others bid 2, 5 and 9. With a $0 counted, the middle would be $2.
  const s = withBudgets(room("room-round-broke", 4), { 0: 0 });
  const h = resolveGroupRound(s, bids({ 1: 9, 2: 2, 3: 5 })).history.at(-1)!;
  assert.deepEqual([h.winner, h.amountPaid, h.how], [3, 5, "bid"]);
  assert.deepEqual(
    h.bids.find((b) => b.seat === 0),
    { seat: 0, passed: true, amount: 0, broke: true },
  );
});

test("a GM with money who passes isn't marked as sitting out", () => {
  const s = room("room-round-pass", 3);
  const h = resolveGroupRound(s, { 0: { passed: true, amount: 0 }, ...bids({ 1: 4, 2: 6 }) }).history.at(-1)!;
  assert.deepEqual(
    h.bids.find((b) => b.seat === 0),
    { seat: 0, passed: true, amount: 0 },
  );
  assert.deepEqual([h.winner, h.amountPaid], [1, 4]);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("when everyone left drafting is broke, they all bid $0 again: the draft finishes, every player at $0, none sent to the back of the line", () => {
  // One GM with money bids on the first player; every other GM is broke, and that GM then runs out too.
  const s = withBudgets(room("room-round-all-broke", 8), { 0: 1, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 });
  const next = resolveGroupRound(s, bids({ 0: 1 }));
  assert.equal(next.done, true);
  assert.equal(groupCurrentPlayer(next), null);
  for (const seat of next.seats) {
    assert.ok(
      seat.roster.every((e) => e !== null),
      `${seat.name}'s roster is full`,
    );
  }
  assert.ok(next.history.slice(1).every((h) => h.amountPaid === 0));
  assert.deepEqual(
    next.history.filter((h) => h.how === "requeued"),
    [],
  );
});

test("without the median rule (Playoff Run), a broke GM still bids $0 and isn't marked", () => {
  const s = withBudgets(room("room-round-plain", 3, false), { 0: 0 });
  const h = resolveGroupRound(s, bids({ 1: 3, 2: 7 })).history.at(-1)!;
  assert.deepEqual(
    h.bids.find((b) => b.seat === 0),
    { seat: 0, passed: false, amount: 0 },
  );
  assert.deepEqual([h.winner, h.amountPaid], [2, 7]);
});

// ── Invalid ──────────────────────────────────────────────────────────

test("a bid over a GM's money counts as all of it, so a broke GM can't bid their way in", () => {
  const s = withBudgets(room("room-round-over", 3), { 0: 0, 1: 3 });
  const h = resolveGroupRound(s, bids({ 0: 50, 1: 50, 2: 1 })).history.at(-1)!;
  assert.equal(h.bids.find((b) => b.seat === 0)?.broke, true);
  assert.deepEqual(
    h.bids.filter((b) => !b.passed).map((b) => [b.seat, b.amount]),
    [
      [1, 3],
      [2, 1],
    ],
  );
  assert.deepEqual([h.winner, h.amountPaid], [2, 1]);
});
