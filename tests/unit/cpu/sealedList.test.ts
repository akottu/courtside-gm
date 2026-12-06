// A CPU seat's sealed bid list for a group draft (generateCpuSealedList,
// src/domain/cpu/cpu.ts; written by src/server/groupOps.ts for CPU seats and bots).
import assert from "node:assert/strict";
import { test } from "node:test";
import { CPU_TIER_IDS, generateCpuSealedList, sealedListWith, sealedStyleFor, type CpuDifficulty } from "@/domain/cpu/cpu";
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

test("each level writes the list its own learned style would, through its own eye", () => {
  const state = withSeed("sealed-style", () => sealedDraft(2));
  for (const tier of CPU_TIER_IDS) {
    const mine = withSeed("sealed-style:list", () => generateCpuSealedList(state, 1, tier));
    const styled = withSeed("sealed-style:list", () => sealedListWith(state, 1, sealedStyleFor("sealed-list", tier)));
    assert.deepEqual(mine, styled, tier);
  }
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
