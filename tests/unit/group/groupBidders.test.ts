// Who is in on the current player in a round-by-round group draft (groupBidders,
// src/domain/pvp/groupDraft.ts): every GM still needing players, broke or not
// (a broke GM bids $0 automatically; groupOwing, built on this, leaves them out).
// Invalid input: n/a, it takes only the server's own GroupState.
import assert from "node:assert/strict";
import { test } from "node:test";
import { groupBidders, groupOwing, startGroupRounds, type GroupState } from "@/domain/pvp/groupDraft";
import { withSeed } from "@/domain/rng";
import { newGroup } from "../../helpers/pvp";

const started = (seed: string, n: number) => withSeed(seed, () => startGroupRounds(newGroup(seed, "all-decades", n)));
/** Seat `seat` with its roster filled from the pool (no one else's players). */
const full = (g: GroupState, seat: number): GroupState => ({
  ...g,
  seats: g.seats.map((s, i) =>
    i === seat ? { ...s, roster: g.pool.slice(0, 5).map((player) => ({ player, paid: 1, userBid: 1, cpuBid: 0 })) } : s,
  ),
});

// ── Happy ───────────────────────────────────────────────────────────

test("at the start every GM is in on the first player", () => {
  assert.deepEqual(groupBidders(started("bidders-start", 4)), [0, 1, 2, 3]);
});

test("a GM with no money left is still in (at $0), though they don't owe a bid", () => {
  const g = started("bidders-broke", 3);
  const broke = { ...g, seats: g.seats.map((s, i) => (i === 1 ? { ...s, budget: 0 } : s)) };

  assert.deepEqual(groupBidders(broke), [0, 1, 2]);
  assert.deepEqual(groupOwing(broke), [0, 2]);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a GM whose roster is full is out of the bidding", () => {
  assert.deepEqual(groupBidders(full(started("bidders-full", 3), 2)), [0, 1]);
});

test("a GM whose open slots are all taken by players waiting to be placed is out of the bidding", () => {
  const g = started("bidders-pending", 3);
  const waiting = g.pool.slice(0, 5).map((player) => ({ player, paid: 1, userBid: 1, cpuBid: 0 }));
  const pending = { ...g, seats: g.seats.map((s, i) => (i === 0 ? { ...s, pending: waiting } : s)) };

  assert.deepEqual(groupBidders(pending), [1, 2]);
});

test("once the draft is done nobody is bidding", () => {
  assert.deepEqual(groupBidders({ ...started("bidders-done", 3), done: true }), []);
});
