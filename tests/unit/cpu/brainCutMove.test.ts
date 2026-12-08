// The CPU's You Cut, I Choose moves (brainCutMove in src/domain/cpu/cpuBrain.ts):
// cutting, a Legend makes an even split; choosing, it takes the better team.
import assert from "node:assert/strict";
import { test } from "node:test";
import { brainCutMove } from "@/domain/cpu/cpuBrain";
import { createModeDraft, nominate, type DraftState } from "@/domain/draft/draft";
import { CUT_TEAM_SIZE, cutTeams, cutTeamScore, startCutDraft } from "@/domain/modes/cutAndChoose";
import { drawPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";
import type { Side } from "@/domain/types";

function cutDraft(seed: string, cutter: Side): DraftState {
  return withSeed(seed, () =>
    startCutDraft(
      createModeDraft({ category: "hall-of-fame", pool: drawPool("hall-of-fame"), difficulty: "legend" }),
      cutter,
    ),
  );
}

// ── Happy ───────────────────────────────────────────────────────────

test("a Legend cutting splits the board within a point, much closer than best-five against the rest", () => {
  let s = cutDraft("cpu-cut-even", "cpu");
  for (let i = 0; i < CUT_TEAM_SIZE; i++) s = nominate(s, "cpu", brainCutMove(s, "legend")!.id);
  const { a, b } = cutTeams(s);
  const gap = Math.abs(cutTeamScore(s, a) - cutTeamScore(s, b));
  const top = [...s.queue].sort((x, y) => y.rating - x.rating);
  const lopsided = cutTeamScore(s, top.slice(0, 5)) - cutTeamScore(s, top.slice(5));
  assert.ok(gap < 1, `gap ${gap}`);
  assert.ok(gap < lopsided, "closer than the top five against the rest");
});

test("a Legend choosing takes the better team", () => {
  let s = cutDraft("cpu-choose", "user");
  const top = [...s.queue].sort((x, y) => y.rating - x.rating);
  for (const p of top.slice(0, 5)) s = nominate(s, "user", p.id);
  const pick = brainCutMove(s, "legend")!;
  assert.ok(
    top.slice(0, 5).some((p) => p.id === pick.id),
    "took the top five",
  );
});

// ── Sad ─────────────────────────────────────────────────────────────

test("once the draft's done there's no move", () => {
  let s = cutDraft("cpu-cut-done", "cpu");
  while (s.phase === "nominating") s = nominate(s, s.nomination!.next, brainCutMove(s, "legend")!.id);
  assert.equal(brainCutMove(s, "legend"), null);
});
