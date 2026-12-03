// A bidding round when one side is out of money (resolveRound,
// src/domain/draft/draft.ts): the broke side has no say, so the side with money
// decides. Its $0 takes the player; its pass leaves him to the broke side. No
// tie, no coin flip, no trip to the back of the queue.
// The base round (ties, coin flips, Sunk Cost) is in tests/unit/draft/resolveRound.
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveRound, type DraftState } from "@/domain/draft/draft";
import { PASS, bid, freshDraft } from "../../helpers/coreCpu";

const filled = (s: DraftState, side: "user" | "cpu") =>
  (side === "user" ? s.userRoster : s.cpuRoster).filter((e) => e !== null).map((e) => e!.player.id);

// ── Happy ────────────────────────────────────────────────────────────

test("a $0 against a broke user goes to the CPU for $0, with no tie and no coin flip", () => {
  const s0 = { ...freshDraft("oom-cpu-takes"), userBudget: 0 };
  const s = resolveRound(s0, bid(0), bid(0));
  assert.deepEqual(
    { winner: s.reveal?.winner, tie: s.reveal?.tie, flip: s.reveal?.coinFlip, paid: s.reveal?.amountPaid },
    { winner: "cpu", tie: false, flip: false, paid: 0 },
  );
  assert.deepEqual(filled(s, "cpu"), [s0.currentPlayer!.id]);
  assert.equal(s.cpuBudget, s0.cpuBudget);
});

test("a $0 against a broke CPU goes to the user", () => {
  const s = resolveRound({ ...freshDraft("oom-user-takes"), cpuBudget: 0 }, bid(0), bid(0));
  assert.equal(s.reveal?.winner, "user");
  assert.equal(s.reveal?.tie, false);
});

test("a player tied once before still goes to the side with money, not to a coin flip", () => {
  const s0 = { ...freshDraft("oom-tied-before"), userBudget: 0 };
  const s = resolveRound({ ...s0, tieCounts: { [s0.currentPlayer!.id]: 1 } }, bid(0), bid(0));
  assert.equal(s.reveal?.winner, "cpu");
  assert.equal(s.reveal?.coinFlip, false);
});

test("a player the side with money passes on goes to the broke side, which can't refuse him", () => {
  const s0 = { ...freshDraft("oom-pass"), cpuBudget: 0 };
  const s = resolveRound(s0, PASS, PASS);
  assert.equal(s.reveal?.winner, "cpu");
  assert.equal(s.reveal?.tie, false);
  assert.deepEqual(filled(s, "cpu"), [s0.currentPlayer!.id]);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("with money on both sides a $0 tie is still a tie: nobody gets him yet", () => {
  const s = resolveRound(freshDraft("oom-both-paid"), bid(0), bid(0));
  assert.equal(s.reveal?.winner, null);
  assert.equal(s.reveal?.tie, true);
});

// ── Invalid input ────────────────────────────────────────────────────

test("a broke side's bid above $0 counts as $0, so the side with money's $0 still takes him", () => {
  const s = resolveRound({ ...freshDraft("oom-overbid"), userBudget: 0 }, bid(7), bid(0));
  assert.equal(s.reveal?.winner, "cpu");
  assert.equal(s.reveal?.userBid, 0);
  assert.equal(s.userBudget, 0);
});
