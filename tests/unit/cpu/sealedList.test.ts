// A CPU seat's sealed bid list for a group draft (generateCpuSealedList,
// src/domain/cpu/cpu.ts; written by src/server/groupOps.ts for CPU seats and bots).
import assert from "node:assert/strict";
import { test } from "node:test";
import { CPU_TIER_IDS, generateCpuSealedList, type CpuDifficulty } from "@/domain/cpu/cpu";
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

test("over 10 seeded drafts Legend puts a larger share of its listed money on above-average players than Starter", () => {
  const share = (d: CpuDifficulty) => {
    let above = 0;
    let total = 0;
    for (let k = 0; k < 10; k++) {
      withSeed(`sealed-share:${k}`, () => {
        const state = sealedDraft(k);
        const avg = state.pool.reduce((t, p) => t + p.rating, 0) / state.pool.length;
        const rating = new Map(state.pool.map((p) => [p.id, p.rating]));
        for (const line of generateCpuSealedList(state, 0, d)) {
          total += line.amount;
          if (rating.get(line.player_id)! > avg) above += line.amount;
        }
      });
    }
    return above / total;
  };
  const legend = share("legend");
  const starter = share("starter");
  assert.ok(legend > starter, `Legend ${legend.toFixed(3)}, Starter ${starter.toFixed(3)}`);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("each level from Starter up passes on some players far below the pool average, where Rookie and Pro bid on them", () => {
  const passes = new Map<CpuDifficulty, number>();
  for (let k = 0; k < 10; k++) {
    withSeed(`sealed-scrubs:${k}`, () => {
      const state = sealedDraft(k);
      for (const d of CPU_TIER_IDS) {
        passes.set(d, (passes.get(d) ?? 0) + generateCpuSealedList(state, 0, d).filter((l) => l.passed).length);
      }
    });
  }
  for (const d of ["starter", "all-star", "superstar", "hall-of-fame", "legend"] as CpuDifficulty[]) {
    assert.ok(passes.get(d)! > 0, `${d} never passed`);
  }
  assert.equal(passes.get("rookie"), 0, "Rookie passed");
  assert.equal(passes.get("pro"), 0, "Pro passed");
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
