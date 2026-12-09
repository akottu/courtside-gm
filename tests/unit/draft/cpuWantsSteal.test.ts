// Whether a CPU side steals (cpuWantsSteal, and advanceAfterReveal deciding
// for a CPU thief at once; src/domain/draft/draft.ts): steals are free, so it
// steals when what he's worth to it plus the money the other side loses
// comes to STEAL_CPU_VALUE.
import assert from "node:assert/strict";
import { test } from "node:test";
import { cpuWantsSteal } from "@/domain/draft/draft";
import { STEAL_CPU_VALUE } from "@/domain/modes/steal";
import { withSeed } from "@/domain/rng";
import { stealDraft, wonBy } from "../../helpers/steal";

const byRating = (seed: string) => {
  const s = stealDraft(seed, { difficulty: "legend" });
  return { s, sorted: [...s.pool].sort((a, b) => b.rating - a.rating) };
};

// ── Happy ────────────────────────────────────────────────────────────

test("a Legend CPU steals the best player in the pool, even one you got for $1", () => {
  const { s, sorted } = byRating("cpu-steal-cheap");
  const yes = withSeed("w", () => cpuWantsSteal(s, { player: sorted[0], from: "user", paid: 1, price: 0 }));
  assert.equal(yes, true);
});

test("it steals even the worst player when you spent big on him: your money goes with him", () => {
  const { s, sorted } = byRating("cpu-steal-burn");
  const yes = withSeed("w", () =>
    cpuWantsSteal(s, { player: sorted.at(-1)!, from: "user", paid: STEAL_CPU_VALUE, price: 0 }),
  );
  assert.equal(yes, true);
});

test("when you win a player the CPU decides at once: the draft never waits on it", () => {
  const s = wonBy(stealDraft("cpu-steal-now"), "user", 3);
  assert.notEqual(s.phase, "stealing");
  assert.equal(s.steal?.offer, null);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("the CPU lets the worst player go when you got him cheap: nothing to gain", () => {
  const { s, sorted } = byRating("cpu-steal-scrub");
  const yes = withSeed("w", () => cpuWantsSteal(s, { player: sorted.at(-1)!, from: "user", paid: 1, price: 0 }));
  assert.equal(yes, false);
});

// ── Invalid ──────────────────────────────────────────────────────────

test("an offer saved before steals were free (no paid) counts the burn as $0", () => {
  const { s, sorted } = byRating("cpu-steal-legacy");
  const legacy = { player: sorted.at(-1)!, from: "user" as const, price: 3 } as unknown as Parameters<
    typeof cpuWantsSteal
  >[1];
  assert.equal(
    withSeed("w", () => cpuWantsSteal(s, legacy)),
    false,
  );
});
