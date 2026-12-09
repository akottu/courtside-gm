// The CPU in Pick Auction (brainPickBid, brainPickAuctionPick in src/domain/cpu/cpuBrain.ts;
// cpuActionFor and cpuNominationFor in src/domain/draft/draft.ts): it bids for a pick on what the
// player it would take is worth to it, takes a real board player with a pick it won, and against a
// side with no money bids $1 (or $0 holding the edge) to take every pick.
import assert from "node:assert/strict";
import { test } from "node:test";
import { cpuActionFor, cpuNominationFor, resolveRound, type DraftState } from "@/domain/draft/draft";
import { brainPickAuctionPick, brainPickBid } from "@/domain/cpu/cpuBrain";
import { startPickAuction } from "@/domain/modes/pickAuction";
import { withSeed } from "@/domain/rng";
import { bid, freshDraft } from "../../helpers/coreCpu";
import type { Side } from "@/domain/types";

const auction = (seed: string, edge: Side = "user", extra: Partial<DraftState> = {}): DraftState =>
  startPickAuction({ ...freshDraft(seed, { difficulty: "legend" }), ...extra }, edge);

// ── Happy ───────────────────────────────────────────────────────────

test("a Legend CPU bids real money for the first pick", () => {
  const a = withSeed("w", () => cpuActionFor(auction("cpu-pa-bid")));
  assert.equal(a.passed, false);
  assert.ok(!a.passed && a.amount > 0 && a.amount <= 25, JSON.stringify(a));
});

test("with a pick won, the CPU takes a player on the board (the same one its pick brain names)", () => {
  const s = resolveRound(auction("cpu-pa-pick"), bid(0), bid(5));
  const p = withSeed("w", () => cpuNominationFor(s));
  assert.ok(p && s.queue.some((q) => q.id === p.id));
  assert.equal(withSeed("w", () => brainPickAuctionPick(s))?.id, p.id);
});

test("with nobody left on the board, there's no pick to name", () => {
  const s = resolveRound(auction("cpu-pa-empty"), bid(0), bid(5));
  assert.equal(brainPickAuctionPick({ ...s, queue: [] }), null);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("against a side with no money, $1 takes the pick, or $0 when the CPU holds the edge", () => {
  assert.deepEqual(brainPickBid(auction("cpu-pa-broke", "user", { userBudget: 0 })), { passed: false, amount: 1 });
  assert.deepEqual(brainPickBid(auction("cpu-pa-broke-edge", "cpu", { userBudget: 0 })), {
    passed: false,
    amount: 0,
  });
});

// ── Invalid ─────────────────────────────────────────────────────────

test("outside the bidding (a pick being made) the CPU has no bid to make", () => {
  const s = resolveRound(auction("cpu-pa-nobid"), bid(3), bid(1));
  assert.deepEqual(cpuActionFor(s), { passed: true });
});
