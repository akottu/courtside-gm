// A group CPU seat's sealed list in a given style: sealedListWith
// (src/domain/cpu/cpu.ts). generateCpuSealedList (sealedList.test.ts) picks the
// style for a level; this file checks what each part of a style does, on the
// same seed so only the style differs.
import assert from "node:assert/strict";
import { test } from "node:test";
import { sealedListWith } from "@/domain/cpu/cpu";
import { createGroupDraft, type GroupState } from "@/domain/pvp/groupDraft";
import { withSeed } from "@/domain/rng";
import { ALL_PLAYERS, CATEGORY, groupSeats } from "../../helpers/cpu";

const state: GroupState = withSeed("slw", () =>
  createGroupDraft(CATEGORY as GroupState["category"], ALL_PLAYERS, groupSeats(4)),
);
const listWith = (style: Parameters<typeof sealedListWith>[2]) =>
  withSeed("slw-list", () => sealedListWith(state, 1, style));

// ── Happy ───────────────────────────────────────────────────────────

test("a bigger star multiplier bids more on the players clearly above the pool average, and the same on the rest", () => {
  const plain = listWith({ star: 1, role: 1 });
  const starry = listWith({ star: 2, role: 1 });
  const avg = state.pool.reduce((t, p) => t + p.rating, 0) / state.pool.length;
  let raised = 0;
  state.pool.forEach((p, i) => {
    if (plain[i].passed) return;
    if (p.rating - avg > 5) {
      assert.ok(starry[i].amount >= plain[i].amount, p.name);
      if (starry[i].amount > plain[i].amount) raised++;
    } else assert.equal(starry[i].amount, plain[i].amount, p.name);
  });
  assert.ok(raised > 0, "no star bid went up");
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a style with a scrub bid bids it on every player the plain style passes on", () => {
  const plain = listWith({ star: 1, role: 1 });
  const scrubby = listWith({ star: 1, role: 1, scrubBid: 3 });
  const passed = plain.flatMap((l, i) => (l.passed ? [i] : []));
  assert.ok(passed.length > 0, "the plain style passes on someone here");
  for (const i of passed) assert.deepEqual(scrubby[i], { player_id: plain[i].player_id, passed: false, amount: 3 });
});

// ── Invalid input ───────────────────────────────────────────────────

test("an empty pool gives an empty list", () => {
  assert.deepEqual(
    withSeed("slw-empty", () => sealedListWith({ ...state, pool: [] }, 0, { star: 1, role: 1 })),
    [],
  );
});
