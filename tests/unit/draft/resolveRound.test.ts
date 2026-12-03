// One blind bidding round from both sides' actions: resolveRound
// (src/domain/draft/draft.ts). Head-to-head calls it on the server; the CPU game
// through submitUserAction. Mode rules on top of it have their own files
// (Second Price: modes/secondPrice, Downhill: modes/downhill); this file holds
// the base round, ties and coin flips, and Sunk Cost's all-pay rule.
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveRound, type DraftState } from "@/domain/draft/draft";
import { withSeed } from "@/domain/rng";
import { STARTING_BUDGET } from "@/domain/types";
import { PASS, bid, freshDraft } from "../../helpers/coreCpu";

const sunkCost = (seed: string): DraftState => ({ ...freshDraft(seed), allPay: true });
const filled = (s: DraftState, side: "user" | "cpu") =>
  (side === "user" ? s.userRoster : s.cpuRoster).filter((e) => e !== null);

// ── Happy ───────────────────────────────────────────────────────────

test("the higher bid wins: the player goes into the winner's roster, the winner pays its bid, the loser nothing", () => {
  const s0 = freshDraft("rr-win");
  const s = resolveRound(s0, bid(7), bid(4));
  assert.equal(s.phase, "revealing");
  assert.deepEqual(
    { winner: s.reveal?.winner, paid: s.reveal?.amountPaid, tie: s.reveal?.tie },
    { winner: "user", paid: 7, tie: false },
  );
  assert.deepEqual([s.userBudget, s.cpuBudget], [STARTING_BUDGET - 7, STARTING_BUDGET]);
  assert.deepEqual(
    filled(s, "user").map((e) => [e!.player.id, e!.paid]),
    [[s0.currentPlayer!.id, 7]],
  );
  assert.equal(filled(s, "cpu").length, 0);
  assert.deepEqual(
    s.history.map((h) => [h.round, h.player.id, h.winner, h.autoAwarded]),
    [[1, s0.currentPlayer!.id, "user", false]],
  );
});

test("Sunk Cost: the user outbids the CPU, pays its bid, and the CPU still pays the bid it lost", () => {
  const s = resolveRound(sunkCost("rr-sunk-1"), bid(9), bid(4));
  assert.equal(s.reveal?.winner, "user");
  assert.deepEqual([s.userBudget, s.cpuBudget], [STARTING_BUDGET - 9, STARTING_BUDGET - 4]);
  assert.equal(s.reveal?.lostBid, 4);
  assert.equal(s.history.at(-1)?.lostBid, 4);
});

test("Sunk Cost: the CPU outbids the user, and the user still pays the bid it lost", () => {
  const s = resolveRound(sunkCost("rr-sunk-2"), bid(3), bid(8));
  assert.equal(s.reveal?.winner, "cpu");
  assert.deepEqual([s.userBudget, s.cpuBudget], [STARTING_BUDGET - 3, STARTING_BUDGET - 8]);
  assert.equal(s.reveal?.lostBid, 3);
});

test("a second tie on the same player is a coin flip: someone wins it at its own bid, placed once the flip is shown", () => {
  const s0 = freshDraft("rr-flip");
  const player = s0.currentPlayer!;
  // Starting state: this player has tied once already.
  const s = withSeed("rr-flip", () => resolveRound({ ...s0, tieCounts: { [player.id]: 1 } }, bid(5), bid(5)));
  const winner = s.reveal!.winner!;
  assert.ok(winner === "user" || winner === "cpu");
  assert.deepEqual(
    { coinFlip: s.reveal?.coinFlip, tie: s.reveal?.tie, paid: s.reveal?.amountPaid, times: s.tieCounts[player.id] },
    { coinFlip: true, tie: true, paid: 5, times: 2 },
  );
  assert.equal(winner === "user" ? s.userBudget : s.cpuBudget, STARTING_BUDGET - 5);
  assert.equal(winner === "user" ? s.cpuBudget : s.userBudget, STARTING_BUDGET);
  // Placement waits for the flip animation (advanceAfterReveal places it).
  assert.equal(s.pendingEntry?.player.id, player.id);
  assert.equal(s.pendingSide, winner);
  assert.equal(filled(s, "user").length + filled(s, "cpu").length, 0);
});

test("the coin flip is seeded: over 20 seeds each side wins some flips, and a seed always flips the same way", () => {
  const s0 = freshDraft("rr-flips");
  const tied = { ...s0, tieCounts: { [s0.currentPlayer!.id]: 1 } };
  const flip = (k: number) => withSeed(`rr-flips:${k}`, () => resolveRound(tied, bid(2), bid(2)).reveal!.winner);
  const winners = Array.from({ length: 20 }, (_, k) => flip(k));
  assert.ok(winners.includes("user") && winners.includes("cpu"), winners.join(","));
  assert.deepEqual(
    Array.from({ length: 20 }, (_, k) => flip(k)),
    winners,
  );
});

test("a second mutual pass on the same player is also a coin flip, and the winner gets him free", () => {
  const s0 = freshDraft("rr-pass-flip");
  const s = withSeed("rr-pass-flip", () =>
    resolveRound({ ...s0, tieCounts: { [s0.currentPlayer!.id]: 1 } }, PASS, PASS),
  );
  assert.equal(s.reveal?.coinFlip, true);
  assert.notEqual(s.reveal?.winner, null);
  assert.equal(s.reveal?.amountPaid, 0);
  assert.deepEqual([s.userBudget, s.cpuBudget], [STARTING_BUDGET, STARTING_BUDGET]);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a first tie has no winner: nobody pays, nobody gets him, and the tie is counted", () => {
  const s0 = freshDraft("rr-tie");
  const s = resolveRound(s0, bid(6), bid(6));
  assert.deepEqual(
    { winner: s.reveal?.winner, tie: s.reveal?.tie, flip: s.reveal?.coinFlip },
    { winner: null, tie: true, flip: false },
  );
  assert.deepEqual([s.userBudget, s.cpuBudget], [STARTING_BUDGET, STARTING_BUDGET]);
  assert.equal(s.tieCounts[s0.currentPlayer!.id], 1);
  assert.equal(filled(s, "user").length + filled(s, "cpu").length, 0);
});

test("a pass against a bid: the bidder wins at its bid and the passer pays nothing", () => {
  const s = resolveRound(freshDraft("rr-pass"), PASS, bid(3));
  assert.deepEqual([s.reveal?.winner, s.reveal?.amountPaid], ["cpu", 3]);
  assert.deepEqual([s.userBudget, s.cpuBudget], [STARTING_BUDGET, STARTING_BUDGET - 3]);
});

test("Sunk Cost: a side that passed loses nothing when the other side wins", () => {
  const s = resolveRound(sunkCost("rr-sunk-pass"), PASS, bid(6));
  assert.equal(s.reveal?.winner, "cpu");
  assert.deepEqual([s.userBudget, s.cpuBudget], [STARTING_BUDGET, STARTING_BUDGET - 6]);
  assert.equal(s.reveal?.lostBid, undefined);
});

test("Sunk Cost: a first tie refunds both bids", () => {
  const s = resolveRound(sunkCost("rr-sunk-tie"), bid(5), bid(5));
  assert.equal(s.reveal?.winner, null);
  assert.deepEqual([s.userBudget, s.cpuBudget], [STARTING_BUDGET, STARTING_BUDGET]);
});

test("Sunk Cost: a coin flip after a second tie charges only the winner", () => {
  const s0 = sunkCost("rr-sunk-flip");
  const s = withSeed("rr-sunk-flip", () =>
    resolveRound({ ...s0, tieCounts: { [s0.currentPlayer!.id]: 1 } }, bid(5), bid(5)),
  );
  assert.equal(s.reveal?.coinFlip, true);
  assert.equal(s.userBudget + s.cpuBudget, 2 * STARTING_BUDGET - 5);
  assert.equal(s.reveal?.lostBid, undefined);
});

test("without Sunk Cost the side that was outbid keeps its money", () => {
  const s = resolveRound(freshDraft("rr-no-sunk"), bid(9), bid(4));
  assert.equal(s.cpuBudget, STARTING_BUDGET);
  assert.equal(s.reveal?.lostBid, undefined);
});

test("a broke side can't pass and has no say: its pass counts as a $0 bid, and the side with money takes the player for $0", () => {
  const s = resolveRound({ ...freshDraft("rr-broke"), userBudget: 0 }, PASS, bid(0));
  assert.deepEqual(
    {
      userPassed: s.reveal?.userPassed,
      userBid: s.reveal?.userBid,
      tie: s.reveal?.tie,
      winner: s.reveal?.winner,
      paid: s.reveal?.amountPaid,
    },
    { userPassed: false, userBid: 0, tie: false, winner: "cpu", paid: 0 },
  );
  assert.equal(s.cpuBudget, STARTING_BUDGET);
});

test("outside the bidding phase nothing happens: the same state comes back", () => {
  const s0 = { ...freshDraft("rr-phase"), phase: "revealing" as const };
  assert.equal(resolveRound(s0, bid(5), bid(3)), s0);
  const none = { ...freshDraft("rr-none"), currentPlayer: null };
  assert.equal(resolveRound(none, bid(5), bid(3)), none);
});

// ── Invalid input ───────────────────────────────────────────────────

test("a bid over the budget counts as the whole budget, a negative bid as $0, and a fraction is rounded", () => {
  const over = resolveRound({ ...freshDraft("rr-over"), userBudget: 10 }, bid(99), bid(4));
  assert.deepEqual([over.reveal?.userBid, over.reveal?.amountPaid, over.userBudget], [10, 10, 0]);
  const negative = resolveRound(freshDraft("rr-neg"), bid(-5), bid(1));
  assert.deepEqual([negative.reveal?.userBid, negative.reveal?.winner], [0, "cpu"]);
  const fraction = resolveRound(freshDraft("rr-frac"), bid(3.6), bid(3));
  assert.deepEqual([fraction.reveal?.userBid, fraction.reveal?.amountPaid], [4, 4]);
});
