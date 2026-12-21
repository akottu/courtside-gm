// Give and Take (src/domain/modes/giveAndTake, resolveRound in src/domain/draft/draft): five pairs, one per
// position, coming up one at a time in a random order, each unseen until it's up. The higher bid pays and gets the better player; the other side gets
// the other one for free. Equal bids go to the side with more money left, then a coin flip.
import assert from "node:assert/strict";
import { test } from "node:test";
import { advanceAfterReveal, flipPerspective, resolveRound, settle, type DraftState } from "@/domain/draft/draft";
import {
  createGiveTakeDraft,
  drawGiveTakePairs,
  giveTakeBoard,
  giveTakePairOf,
  giveTakeToCome,
  GIVE_TAKE_PAIRS,
  pairGap,
} from "@/domain/modes/giveAndTake";
import { withSeed } from "@/domain/rng";
import { DEFAULT_POOL, ROSTER_POSITIONS } from "@/domain/types";

const BID = (amount: number) => ({ passed: false as const, amount });
const PASS = { passed: true as const };
const fresh = (seed: string, pool = DEFAULT_POOL) => withSeed(seed, () => createGiveTakeDraft(pool, "starter"));
const pairUp = (d: DraftState) => giveTakePairOf(d, d.currentPlayer!.id)!;
const round = (d: DraftState, user: Parameters<typeof resolveRound>[1], cpu: Parameters<typeof resolveRound>[2]) =>
  withSeed(`round-${d.history.length}`, () => resolveRound(d, user, cpu));

// ── Happy ───────────────────────────────────────────────────────────

test("a draft deals five pairs, one at each position, ten different players, better one first", () => {
  const d = fresh("gt-deal");
  assert.equal(d.pool.length, GIVE_TAKE_PAIRS);
  const pairs = d.pool.map((p) => giveTakePairOf(d, p.id)!);
  assert.deepEqual(pairs.map((p) => p.position).sort(), [...ROSTER_POSITIONS].sort());
  for (const p of pairs) assert.equal(ROSTER_POSITIONS[p.slot], p.position, `${p.position} goes to its own spot`);
  const ids = pairs.flatMap((p) => [p.better.id, p.worse.id]);
  assert.equal(new Set(ids).size, 10, "no player twice");
  for (const p of pairs) {
    assert.ok(p.better.rating >= p.worse.rating, `${p.position}: the better one is first`);
    assert.equal(pairGap(p), p.better.rating - p.worse.rating);
    // Modern Day has plenty at every position: both are natural there.
    assert.equal(p.better.positions[0], p.position);
    assert.equal(p.worse.positions[0], p.position);
  }
  assert.equal(d.currentPlayer?.id, pairs[0].id, "the first pair dealt is up first");
  assert.deepEqual(fresh("gt-deal").pool, d.pool, "the same seed deals the same pairs");
});

test("the pairs come up in a random order: different drafts start at different positions and run in different orders", () => {
  const orders = Array.from({ length: 30 }, (_, i) =>
    fresh(`gt-order-${i}`)
      .pool.map((p) => p.positions[0])
      .join(" "),
  );
  const firsts = new Set(orders.map((o) => o.split(" ")[0]));
  assert.equal(firsts.size, ROSTER_POSITIONS.length, `every position comes up first sometimes: ${Array.from(firsts)}`);
  assert.ok(new Set(orders).size > 20, "orders vary");
  assert.ok(
    orders.filter((o) => o === ROSTER_POSITIONS.join(" ")).length < 5,
    "PG to C is no more likely than any order",
  );
});

test("the higher bid pays and gets the better player at the pair's spot; the other side gets the other one free", () => {
  const d = fresh("gt-bid");
  const pair = pairUp(d);
  const next = round(d, BID(7), BID(3));
  assert.equal(next.userRoster[pair.slot]?.player.id, pair.better.id);
  assert.equal(next.userRoster[pair.slot]?.paid, 7);
  assert.equal(next.cpuRoster[pair.slot]?.player.id, pair.worse.id);
  assert.equal(next.cpuRoster[pair.slot]?.paid, 0);
  assert.equal(next.userBudget, 18);
  assert.equal(next.cpuBudget, 25, "the side that lost the bid keeps its money");
  assert.equal(next.reveal?.winner, "user");
  assert.deepEqual(next.reveal?.given, { better: pair.better, worse: pair.worse });
  assert.equal(next.reveal?.moneyTie, undefined);
});

test("equal bids go to the side with more money left, which pays its bid", () => {
  let d = fresh("gt-money");
  d = settle(round(d, BID(1), BID(5))); // the CPU spends $5 on the PG pair: the user has more left
  const pair = pairUp(d);
  const next = round(d, BID(4), BID(4));
  assert.equal(next.reveal?.winner, "user");
  assert.equal(next.reveal?.moneyTie, true);
  assert.equal(next.reveal?.coinFlip, false);
  assert.equal(next.userRoster[pair.slot]?.player.id, pair.better.id);
  assert.equal(next.userBudget, 21);
});

test("equal bids and equal money are a coin flip: someone always gets the better player, and the pair isn't requeued", () => {
  const winners = new Set<string>();
  for (let i = 0; i < 12; i++) {
    const d = fresh(`gt-flip-${i}`);
    const pair = pairUp(d);
    const next = withSeed(`flip-${i}`, () => resolveRound(d, BID(3), BID(3)));
    assert.equal(next.reveal?.coinFlip, true);
    const w = next.reveal!.winner!;
    winners.add(w);
    assert.equal((w === "user" ? next.userRoster : next.cpuRoster)[pair.slot]?.player.id, pair.better.id);
    assert.equal(settle(next).queue.length, GIVE_TAKE_PAIRS - 2, "on to the next pair; nothing goes back in line");
  }
  assert.deepEqual(Array.from(winners).sort(), ["cpu", "user"], "either side can win the flip");
});

test("five rounds finish the draft: both rosters full, all ten players placed once, at their positions", () => {
  let d = fresh("gt-full");
  for (const [u, c] of [
    [5, 2],
    [0, 4],
    [6, 6],
    [3, 1],
    [9, 2],
  ] as const) {
    d = settle(round(d, BID(u), BID(c)));
  }
  assert.equal(d.phase, "done");
  const placed = [...d.userRoster, ...d.cpuRoster];
  assert.ok(placed.every(Boolean));
  assert.equal(new Set(placed.map((e) => e!.player.id)).size, 10);
  assert.equal(d.history.length, 5);
  for (const roster of [d.userRoster, d.cpuRoster]) {
    roster.forEach((e, slot) => assert.equal(e!.player.positions[0], ROSTER_POSITIONS[slot], `slot ${slot}`));
  }
});

test("the board shows the pairs that have come up, in order, with how they went, and only the positions still to come", () => {
  let d = fresh("gt-board");
  const first = pairUp(d);
  assert.deepEqual(
    giveTakeBoard(d).map((r) => [r.pair.id, r.current]),
    [[first.id, true]],
    "at the start, only the pair up now",
  );
  d = settle(round(d, BID(6), BID(2)));
  const rows = giveTakeBoard(d);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].pair.id, first.id);
  assert.deepEqual(rows[0].outcome, { winner: "user", price: 6, how: "bid" });
  assert.equal(rows[1].pair.id, pairUp(d).id);
  assert.equal(rows[1].current, true);
  assert.equal(rows[1].outcome, null);
  // The other three: their positions, PG to C, not the order they'll come up in.
  const seen = new Set([first.position, pairUp(d).position]);
  assert.deepEqual(
    giveTakeToCome(d),
    ROSTER_POSITIONS.filter((p) => !seen.has(p)),
  );
});

// ── Sad ─────────────────────────────────────────────────────────────

test("both passing is equal bids of $0: the side with more money gets the better player for nothing", () => {
  let d = fresh("gt-pass");
  d = settle(round(d, BID(0), BID(2)));
  const pair = pairUp(d);
  const next = round(d, PASS, PASS);
  assert.equal(next.reveal?.winner, "user");
  assert.equal(next.reveal?.moneyTie, true);
  assert.equal(next.userRoster[pair.slot]?.player.id, pair.better.id);
  assert.equal(next.userRoster[pair.slot]?.paid, 0);
});

test("a side out of money bids $0, so any bid takes the better player from it", () => {
  let d = fresh("gt-broke");
  d = settle(round(d, BID(25), BID(0))); // the user spends everything on the PG pair
  const pair = pairUp(d);
  const next = round(d, BID(10), BID(1));
  assert.equal(next.reveal?.userBid, 0);
  assert.equal(next.reveal?.winner, "cpu");
  assert.equal(next.cpuRoster[pair.slot]?.player.id, pair.better.id);
});

test("seen from the other side, the pair's outcome flips with it", () => {
  const d = round(fresh("gt-flip-view"), BID(8), BID(2));
  const view = flipPerspective(d);
  assert.equal(view.reveal?.winner, "cpu");
  assert.deepEqual(view.reveal?.given, d.reveal?.given);
  assert.equal(advanceAfterReveal(d).phase, "bidding");
});

test("after the last pair nothing is still to come, and the board shows all five in the order they came up", () => {
  let d = fresh("gt-board-end");
  const order = d.pool.map((p) => p.id);
  for (let i = 0; i < GIVE_TAKE_PAIRS; i++) d = settle(round(d, BID(1), BID(2)));
  assert.deepEqual(giveTakeToCome(d), []);
  assert.deepEqual(
    giveTakeBoard(d).map((r) => r.pair.id),
    order,
  );
  assert.ok(giveTakeBoard(d).every((r) => r.outcome && !r.current));
});

// ── Invalid ─────────────────────────────────────────────────────────

test("a pool too small for ten different players can't be dealt", () => {
  // An unknown pool has no players at all.
  assert.equal(
    withSeed("gt-none", () => drawGiveTakePairs("no-such-pool")),
    null,
  );
  assert.throws(() => withSeed("gt-none", () => createGiveTakeDraft("no-such-pool", "starter")), /too few players/);
});

test("bids outside the budget are held to it, and a negative bid counts as $0", () => {
  const d = fresh("gt-clamp");
  const next = round(d, BID(99), BID(-4));
  assert.equal(next.reveal?.userBid, 25);
  assert.equal(next.reveal?.cpuBid, 0);
  assert.equal(next.userBudget, 0);
});

test("a round on a finished draft, or with nobody up, changes nothing", () => {
  let d = fresh("gt-done");
  for (let i = 0; i < 5; i++) d = settle(round(d, BID(1), BID(0)));
  assert.equal(d.phase, "done");
  assert.equal(round(d, BID(1), BID(1)), d);
});

test("a draft that isn't Give and Take has no pairs on the board and none to come", () => {
  const d = fresh("gt-other");
  const plain = { ...d, giveTake: undefined };
  assert.deepEqual(giveTakeBoard(plain), []);
  assert.deepEqual(giveTakeToCome(plain), []);
});
