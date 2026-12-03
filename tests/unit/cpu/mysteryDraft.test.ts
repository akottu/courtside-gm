// A whole Mystery draft against the CPU (createModeDraft, submitUserAction,
// settle in src/domain/draft/draft.ts, with the Mystery CPU buying hints as
// it goes), played to the end over fixed seeds.
import assert from "node:assert/strict";
import { test } from "node:test";
import { sharpnessOf } from "@/domain/cpu/cpuBrain";
import type { CpuDifficulty } from "@/domain/cpu/cpu";
import { HINT_POLICY, chooseHints, hintSpend, hintsHeld, withHints } from "@/domain/cpu/mysteryBrain";
import { createModeDraft, placeUserPick, settle, submitUserAction } from "@/domain/draft/draft";
import type { HintType } from "@/domain/modes/mystery";
import { drawPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";
import { ROSTER_SIZE, STARTING_BUDGET } from "@/domain/types";
import { CATEGORY, paidBy } from "../../helpers/cpu";

interface CpuPurchase {
  hints: HintType[];
  budgetAfter: number;
  openSpots: number;
}

/**
 * Plays a whole Mystery draft against the CPU. The user buys hints with the
 * rule a sharp CPU would use (from its own side) and bids $3 on everyone.
 * Records what the CPU bought each round and every budget along the way.
 * Results are cached: each seeded draft is deterministic, so the tests below
 * read the same drafts instead of replaying them (nothing mutates them).
 */
const played = new Map<string, ReturnType<typeof playMysteryOnce>>();
function playMystery(seed: string, difficulty: CpuDifficulty) {
  const key = `${seed}|${difficulty}`;
  if (!played.has(key)) played.set(key, playMysteryOnce(seed, difficulty));
  return played.get(key)!;
}

function playMysteryOnce(seed: string, difficulty: CpuDifficulty) {
  return withSeed(seed, () => {
    let s = createModeDraft({ category: CATEGORY, pool: drawPool(CATEGORY), difficulty, mode: "mystery" });
    const purchases: CpuPurchase[] = [];
    const budgets: number[] = [];
    for (let guard = 0; guard < 300; guard++) {
      s = settle(s);
      if (s.phase === "done") break;
      if (s.phase === "bidding") {
        s = withHints(
          s,
          "user",
          chooseHints(s, "user", 1, () => 0.5),
        );
        const before = s;
        s = submitUserAction(s, { passed: false, amount: Math.min(s.userBudget, 3) });
        const got = s.mysteryHints?.cpu;
        const spentNow = hintSpend(s, "cpu") - hintSpend(before, "cpu");
        if (spentNow > 0 && got) {
          const held = hintsHeld(before, "cpu");
          purchases.push({
            hints: got.hints.filter((h) => !held.includes(h)),
            budgetAfter: before.cpuBudget - spentNow,
            openSpots: before.cpuRoster.filter((e) => !e).length,
          });
        }
      } else if (s.phase === "placing" && s.placementOptions) {
        s = placeUserPick(s, s.placementOptions[0]);
      } else break;
      budgets.push(s.userBudget, s.cpuBudget);
    }
    return { s, purchases, budgets };
  });
}

test("seeded Mystery drafts at four levels end with two full rosters of different pool players", () => {
  for (const level of ["rookie", "pro", "starter", "superstar"] as CpuDifficulty[]) {
    for (let k = 0; k < 3; k++) {
      const { s } = playMystery(`mystery-${level}-${k}`, level);
      const label = `${level} #${k}`;
      assert.equal(s.phase, "done", label);
      const ids = [...s.userRoster, ...s.cpuRoster].map((e) => {
        assert.ok(e, `${label}: every roster spot filled`);
        return e!.player.id;
      });
      assert.equal(ids.length, 2 * ROSTER_SIZE);
      assert.equal(new Set(ids).size, ids.length, `${label}: nobody drafted twice`);
      const poolIds = new Set([...s.pool, ...(s.reservePool ?? [])].map((p) => p.id));
      assert.ok(
        ids.every((id) => poolIds.has(id)),
        `${label}: everyone came from the pool`,
      );
    }
  }
});

test("in seeded Mystery drafts no budget goes negative, and players + hints + what's left come to $25 for each side", () => {
  for (const level of ["rookie", "pro", "starter", "superstar"] as CpuDifficulty[]) {
    for (let k = 0; k < 3; k++) {
      const { s, budgets } = playMystery(`mystery-${level}-${k}`, level);
      const label = `${level} #${k}`;
      assert.ok(
        budgets.every((b) => b >= 0),
        `${label}: a budget went negative`,
      );
      assert.equal(paidBy(s.cpuRoster) + hintSpend(s, "cpu") + s.cpuBudget, STARTING_BUDGET, `${label} CPU`);
      assert.equal(paidBy(s.userRoster) + hintSpend(s, "user") + s.userBudget, STARTING_BUDGET, `${label} user`);
    }
  }
});

test("in seeded Mystery drafts Rookie and Pro buy at most one cheap hint a player and keep $2 back", () => {
  let bought = 0;
  for (const level of ["rookie", "pro"] as const) {
    assert.ok(sharpnessOf("standard", level) < sharpnessOf("standard", "superstar"));
    for (let k = 0; k < 3; k++) {
      for (const p of playMystery(`mystery-${level}-${k}`, level).purchases) {
        bought++;
        assert.equal(p.hints.length, 1);
        assert.ok(["position", "era", "team"].includes(p.hints[0]), p.hints[0]);
        assert.ok(p.budgetAfter >= 2, "keeps $2 back");
      }
    }
  }
  assert.ok(bought > 0, "beginners do buy hints now and then");
});

test("in seeded Mystery drafts All-NBA and Legend buy only the tier and rating, keeping $4 per open spot back", () => {
  let bought = 0;
  for (const level of ["superstar", "legend"] as CpuDifficulty[]) {
    for (let k = 0; k < (level === "legend" ? 1 : 3); k++) {
      for (const p of playMystery(`mystery-${level}-${k}`, level).purchases) {
        bought++;
        assert.ok(
          p.hints.every((h) => h === "tier" || h === "rating"),
          p.hints.join(),
        );
        if (p.hints.includes("rating")) assert.ok(p.hints.includes("tier"));
        const keep = Math.max(3, p.openSpots * HINT_POLICY.keepPerSlot);
        assert.ok(p.budgetAfter >= keep, `kept $${p.budgetAfter}, wanted $${keep} back`);
      }
    }
  }
  assert.ok(bought > 0, "sharp levels do buy hints");
});

// Sad and invalid input: covered per step in mysteryHintChoice.test.ts and
// mysteryHintPurchase.test.ts; a whole draft only has the happy path.
