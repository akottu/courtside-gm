// Whether a CPU side steals (cpuWantsSteal, and advanceAfterReveal deciding
// for a CPU thief at once; src/domain/draft/draft.ts): it steals when it would
// bid close to the steal price on the player right now.
import assert from "node:assert/strict";
import { test } from "node:test";
import { cpuWantsSteal } from "@/domain/draft/draft";
import { withSeed } from "@/domain/rng";
import { stealDraft, wonBy } from "../../helpers/steal";

const best = (seed: string) => {
  const s = stealDraft(seed, { difficulty: "legend" });
  return [...s.pool].sort((a, b) => b.rating - a.rating)[0];
};

// ── Happy ────────────────────────────────────────────────────────────

test("a Legend CPU steals the best player in the pool when you got him for $1", () => {
  const s = stealDraft("cpu-steal-cheap", { difficulty: "legend" });
  const player = best("cpu-steal-cheap");
  const yes = withSeed("w", () => cpuWantsSteal(s, { player, from: "user", price: 2 }));
  assert.equal(yes, true);
});

test("when you win a player the CPU decides at once: the draft never waits on it", () => {
  const s = wonBy(stealDraft("cpu-steal-now"), "user", 3);
  assert.notEqual(s.phase, "stealing");
  assert.equal(s.steal?.offer, null);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("the CPU won't pay most of its money to steal the worst player", () => {
  const s = stealDraft("cpu-steal-dear", { difficulty: "legend" });
  const player = [...s.pool].sort((a, b) => a.rating - b.rating)[0];
  const yes = withSeed("w", () => cpuWantsSteal(s, { player, from: "user", price: 24 }));
  assert.equal(yes, false);
});

// ── Invalid ──────────────────────────────────────────────────────────

test("a steal priced past everything the CPU has is never taken, however good he is", () => {
  const s = stealDraft("cpu-steal-past-budget", { difficulty: "legend" });
  const yes = withSeed("w", () => cpuWantsSteal(s, { player: best("cpu-steal-past-budget"), from: "user", price: 99 }));
  assert.equal(yes, false);
});
