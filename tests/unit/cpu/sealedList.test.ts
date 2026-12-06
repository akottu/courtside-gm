// A CPU seat's sealed bid list for a group draft (generateCpuSealedList,
// src/domain/cpu/cpu.ts; written by src/server/groupOps.ts for CPU seats and bots).
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CPU_TIER_IDS,
  generateCpuSealedList,
  refineSealedList,
  SEALED_LOOKS,
  sealedListWith,
  sealedStyleFor,
  type CpuDifficulty,
} from "@/domain/cpu/cpu";
import { CATEGORIES } from "@/domain/players/categories";
import { createGroupDraft } from "@/domain/pvp/groupDraft";
import { withSeed } from "@/domain/rng";
import { STARTING_BUDGET } from "@/domain/types";
import { ALL_DIFFICULTIES, ALL_PLAYERS, groupSeats } from "../../helpers/cpu";

/** A fresh 4-seat sealed group draft in the kth category. */
const sealedDraft = (k: number) => createGroupDraft(CATEGORIES[k % CATEGORIES.length].id, ALL_PLAYERS, groupSeats(4));

// ── Happy ───────────────────────────────────────────────────────────

test("every level's list has one line per pool player, in pool order, each $0 to $25 and a pass bidding $0", () => {
  for (let k = 0; k < 20; k++) {
    withSeed(`sealed:${k}`, () => {
      const state = sealedDraft(k);
      for (const difficulty of ALL_DIFFICULTIES) {
        const list = generateCpuSealedList(state, k % 4, difficulty);
        assert.deepEqual(
          list.map((l) => l.player_id),
          state.pool.map((p) => p.id),
          difficulty,
        );
        for (const line of list) {
          assert.ok(
            Number.isInteger(line.amount) && line.amount >= 0 && line.amount <= STARTING_BUDGET,
            `${line.amount}`,
          );
          if (line.passed) assert.equal(line.amount, 0);
        }
      }
    });
  }
});

test("two seats at the same level in the same draft write different lists", () => {
  const state = withSeed("sealed-seats", () => sealedDraft(0));
  const a = withSeed("sealed-seats:list", () => generateCpuSealedList(state, 0, "starter"));
  const b = withSeed("sealed-seats:list", () => generateCpuSealedList(state, 1, "starter"));
  assert.notDeepEqual(a, b);
});

test("each level writes the list its own learned style would, through its own eye, tested as far as its level looks", () => {
  const state = withSeed("sealed-style", () => sealedDraft(2));
  for (const tier of CPU_TIER_IDS) {
    const mine = withSeed("sealed-style:list", () => generateCpuSealedList(state, 1, tier));
    const style = sealedStyleFor("sealed-list", tier);
    const styled = withSeed("sealed-style:list", () =>
      refineSealedList(state, 1, sealedListWith(state, 1, style), SEALED_LOOKS[tier], style.eye),
    );
    assert.deepEqual(mine, styled, tier);
  }
});

test("a refined list is still one legal line per pool player; with no looks it's the list unchanged", () => {
  const state = withSeed("sealed-refine", () => sealedDraft(4));
  const list = withSeed("sealed-refine:list", () => sealedListWith(state, 0, sealedStyleFor("sealed-list", "legend")));
  const refined = withSeed("sealed-refine:look", () => refineSealedList(state, 0, list, 4));
  assert.deepEqual(
    refined.map((l) => l.player_id),
    list.map((l) => l.player_id),
  );
  for (const l of refined) assert.ok(l.amount >= 0 && l.amount <= STARTING_BUDGET && (!l.passed || l.amount === 0));
  assert.equal(refineSealedList(state, 0, list, 0), list);
  assert.equal(refineSealedList(state, 0, list, -3), list, "a negative number of looks is none");
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a misjudging eye changes what the same style bids; a perfect eye bids on true ratings, every time", () => {
  const state = withSeed("sealed-eye", () => sealedDraft(5));
  const style = sealedStyleFor("sealed-list", "legend");
  const list = (eye: number, seed: string) => withSeed(seed, () => sealedListWith(state, 0, { ...style, eye }));
  assert.notDeepEqual(list(16, "a"), list(0, "a"));
  assert.deepEqual(list(0, "a"), list(0, "a"));
});

// ── Invalid input ───────────────────────────────────────────────────

test("the old ids easy, medium and hard write the same list as Pro, Starter and All-NBA, and no level given writes Starter's", () => {
  const state = withSeed("sealed-legacy", () => sealedDraft(3));
  const list = (d?: CpuDifficulty) => withSeed("sealed-legacy:list", () => generateCpuSealedList(state, 2, d));
  assert.deepEqual(list("easy"), list("pro"));
  assert.deepEqual(list("medium"), list("starter"));
  assert.deepEqual(list("hard"), list("superstar"));
  assert.deepEqual(list(undefined), list("starter"));
});
