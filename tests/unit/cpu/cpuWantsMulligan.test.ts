// Whether the CPU calls its mulligan (cpuWantsMulligan, src/domain/draft/draft.ts): on a
// player it bid on and lost cheaply enough that it would now outbid the price, yes;
// on one that went for more than it would ever pay, no.
import assert from "node:assert/strict";
import { test } from "node:test";
import { brainBid } from "@/domain/cpu/cpuBrain";
import { cpuWantsMulligan, createModeDraft, resolveRound, type DraftState } from "@/domain/draft/draft";
import { freshMulligans } from "@/domain/modes/mulligan";
import { drawPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";

/** A Mulligan draft whose first player is the best in the pool (the one worth fighting over). */
function draftWithStarFirst(seed: string): DraftState {
  return withSeed(seed, () => {
    const pool = [...drawPool("hall-of-fame")].sort((a, b) => b.rating - a.rating);
    const s = createModeDraft({ category: "hall-of-fame", pool, difficulty: "legend" });
    return { ...s, mulligan: freshMulligans() };
  });
}

/** The user wins the first player for `price`, the CPU having bid $1; the offer the CPU gets. */
function cpuOffer(seed: string, price: number) {
  const s = draftWithStarFirst(seed);
  const after = resolveRound(s, { passed: false, amount: price }, { passed: false, amount: 1 });
  return {
    s: after,
    offer: { player: s.currentPlayer!, from: "user" as const, paid: price, first: { user: price, cpu: 1 } },
  };
}

// ── Happy ───────────────────────────────────────────────────────────

test("the best player in the pool gone for $2: the CPU calls its mulligan", () => {
  const { s, offer } = cpuOffer("cpu-mull-cheap", 2);
  const worth = brainBid({ ...s, currentPlayer: offer.player, phase: "bidding" }, "legend");
  assert.ok(!worth.passed && worth.amount > 2, "the CPU values him over $2");
  assert.equal(cpuWantsMulligan(s, offer), true);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("he went for all $25: more than the CPU can pay, so it lets him go", () => {
  const { s, offer } = cpuOffer("cpu-mull-dear", 25);
  assert.equal(cpuWantsMulligan(s, offer), false);
});

test("the same position gets the same call", () => {
  const { s, offer } = cpuOffer("cpu-mull-same", 4);
  assert.equal(cpuWantsMulligan(s, offer), cpuWantsMulligan(s, offer));
});
