// How the top CPU levels read their opponent during a draft (readOpponent and
// opponentModel, src/domain/cpu/cpuBrain.ts): how much more or less than the
// plain quick bid it pays, and whether more on stars or on depth.
import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_STRATEGY, opponentModel, readOpponent } from "@/domain/cpu/cpuBrain";
import { resolveRound, settle, type BidAction, type DraftState } from "@/domain/draft/draft";
import { withSeed } from "@/domain/rng";
import { bid, freshDraft, PASS } from "../../helpers/coreCpu";

/**
 * A draft `rounds` rounds in, the opponent ("user") bidding what `theirs`
 * says for each player and the CPU a steady $3.
 */
function played(seed: string, rounds: number, theirs: (s: DraftState) => BidAction): DraftState {
  return withSeed(`${seed}:play`, () => {
    let s = freshDraft(seed);
    for (let r = 0; r < rounds && s.phase === "bidding"; r++) s = settle(resolveRound(s, theirs(s), bid(3)));
    return s;
  });
}

/** Whether the player up now is in the top half of the pool by rating. */
function isStar(s: DraftState): boolean {
  const ranked = [...s.pool].sort((a, b) => b.rating - a.rating);
  return ranked.indexOf(s.currentPlayer!) < ranked.length / 2;
}

// ── Happy ───────────────────────────────────────────────────────────

test("an opponent who pays big reads as paying more than one who pays a dollar", () => {
  const big = readOpponent(played("read-bias", 4, (s) => bid(Math.min(25, s.userBudget))));
  const small = readOpponent(played("read-bias", 4, () => bid(1)));
  assert.ok(big.bias > small.bias + 1, `big ${big.bias.toFixed(2)} vs small ${small.bias.toFixed(2)}`);
  assert.ok(big.weight > 0 && small.weight > 0);
});

test("an opponent who spends on stars and passes on the rest tilts toward stars; the reverse tilts away", () => {
  const stars = readOpponent(played("read-tilt", 6, (s) => (isStar(s) ? bid(Math.min(15, s.userBudget)) : PASS)));
  const depth = readOpponent(played("read-tilt", 6, (s) => (isStar(s) ? PASS : bid(Math.min(15, s.userBudget)))));
  assert.ok(stars.tilt > 0, `stars tilt ${stars.tilt.toFixed(2)}`);
  assert.ok(depth.tilt < 0, `depth tilt ${depth.tilt.toFixed(2)}`);
});

test("the more bids it has seen, the more it trusts its read", () => {
  const few = readOpponent(played("read-weight", 1, () => bid(2)));
  const many = readOpponent(played("read-weight", 5, () => bid(2)));
  assert.ok(many.weight > few.weight, `${few.weight.toFixed(2)} → ${many.weight.toFixed(2)}`);
  assert.ok(many.weight < 1);
});

test("with a full read, it imagines the opponent paying as it has been: more overall and more on stars", () => {
  const model = opponentModel({ bias: 0.5, tilt: 0.8, spread: 0.3, weight: 1 }, 1, 0.4);
  assert.ok(Math.abs(model.greed - Math.exp(0.5)) < 1e-9);
  assert.ok(Math.abs(model.star - 0.8) < 1e-9);
  assert.ok(Math.abs(model.guess - 0.3) < 1e-9, "as unpredictable as it has actually been");
});

// ── Sad ─────────────────────────────────────────────────────────────

test("before any bid there is nothing to read", () => {
  assert.deepEqual(readOpponent(freshDraft("read-none")), { bias: 0, tilt: 0, spread: 0, weight: 0 });
});

test("a level that doesn't adapt, or has read nothing, imagines the plain bidder", () => {
  const read = { bias: 0.9, tilt: -1, spread: 0.6, weight: 0.8 };
  assert.deepEqual(opponentModel(read, 0, 0.4), { ...DEFAULT_STRATEGY, guess: 0.4 });
  assert.deepEqual(opponentModel({ ...read, weight: 0 }, 1, 0.4), { ...DEFAULT_STRATEGY, guess: 0.4 });
});

// ── Invalid input ───────────────────────────────────────────────────

test("a half-trusted read moves the model only part of the way", () => {
  const model = opponentModel({ bias: 1, tilt: 1, spread: 0.2, weight: 1 }, 0.5, 0.4);
  assert.ok(model.greed > 1 && model.greed < Math.exp(1), `greed ${model.greed}`);
  assert.ok(model.star > 0 && model.star < 1, `star ${model.star}`);
});
