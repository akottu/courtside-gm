// The five a CPU level picks on a puzzle (cpuPuzzlePicks,
// src/domain/modes/perfectPuzzles.ts; bots play puzzles with it): each player's
// rating misjudged by the level's eye for this try, then the best affordable
// team by those ratings. Legend sees true ratings, so always builds a perfect team.
// Invalid input: n/a, the tier is a CpuTier from normalizeDifficulty.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { CpuTier } from "@/domain/cpu/cpu";
import { cpuPuzzlePicks, puzzlePlayers, puzzleResult } from "@/domain/modes/perfectPuzzles";
import { PERFECT_BUDGET, bestTeam, costOf, perfectScore } from "@/domain/modes/perfectTeam";
import { madeUpPuzzle, realPuzzles } from "../../helpers/perfectPuzzles";

const REAL = realPuzzles(8).map((ref) => ({ ref, priced: puzzlePlayers(ref) }));
const MADE_UP = Array.from({ length: 16 }, (_, i) => madeUpPuzzle(`cpp-${i}`));
const points = (tier: CpuTier) =>
  MADE_UP.reduce((sum, priced, i) => {
    const best = bestTeam(priced, "modern-day").score;
    return sum + puzzleResult(perfectScore(cpuPuzzlePicks(priced, "modern-day", tier, `t${i}`), "modern-day"), best);
  }, 0);

// ── Happy ────────────────────────────────────────────────────────────

test("Legend builds a perfect team on every real puzzle", () => {
  for (const { ref, priced } of REAL) {
    const picks = cpuPuzzlePicks(priced, ref.category, "legend", "t");
    assert.equal(puzzleResult(perfectScore(picks, ref.category), bestTeam(priced, ref.category).score), 1, ref.id);
  }
});

test("every level picks five real players from the puzzle, within the budget", () => {
  const { ref, priced } = REAL[0];
  for (const tier of ["rookie", "starter", "legend"] as const) {
    const picks = cpuPuzzlePicks(priced, ref.category, tier, "t");
    assert.equal(picks.length, 5, tier);
    assert.ok(
      picks.every((p) => priced.includes(p)),
      tier,
    );
    assert.ok(costOf(picks) <= PERFECT_BUDGET, tier);
  }
});

test("the same try picks the same five", () => {
  const priced = MADE_UP[0];
  assert.deepEqual(
    cpuPuzzlePicks(priced, "modern-day", "pro", "same").map((p) => p.player.id),
    cpuPuzzlePicks(priced, "modern-day", "pro", "same").map((p) => p.player.id),
  );
});

test("each try misjudges afresh: a weak level's picks on one puzzle differ from try to try", () => {
  const { ref, priced } = REAL[0];
  const tries = new Set(
    Array.from({ length: 6 }, (_, t) =>
      cpuPuzzlePicks(priced, ref.category, "rookie", `try-${t}`)
        .map((p) => p.player.id)
        .sort()
        .join(","),
    ),
  );
  assert.ok(tries.size > 1, `${tries.size} different teams in 6 tries`);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a weaker level solves fewer puzzles than a stronger one: Rookie < Starter < Legend", () => {
  const rookie = points("rookie");
  const starter = points("starter");
  const legend = points("legend");
  assert.ok(rookie < starter && starter < legend, `${rookie} < ${starter} < ${legend}`);
  assert.equal(legend, MADE_UP.length);
});
