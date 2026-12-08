// The CPU's Snake Draft pick (brainSnakePick in src/domain/cpu/cpuBrain.ts,
// which the draft's cpuNominationFor hands Snake Draft to): a player on the board, the same one every time
// for the same position, and the one that wins the draft when only one does.
import assert from "node:assert/strict";
import { test } from "node:test";
import { cpuNominationFor, createModeDraft, nominate, type DraftState } from "@/domain/draft/draft";
import { brainSnakePick } from "@/domain/cpu/cpuBrain";
import { snakeBoard, startSnakeDraft } from "@/domain/modes/snakeDraft";
import { drawPool, getPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";
import type { Player } from "@/domain/types";

function snakeDraft(seed: string): DraftState {
  return withSeed(seed, () =>
    startSnakeDraft(
      createModeDraft({
        category: "hall-of-fame",
        pool: snakeBoard(drawPool("hall-of-fame"), getPool("hall-of-fame")),
        difficulty: "legend",
      }),
      "cpu",
    ),
  );
}

/** Plays the first eight picks (both sides take the best-rated), so the CPU (first) is up for its last pick. */
function toLastCpuPick(s: DraftState): DraftState {
  while (s.phase === "nominating" && s.history.length < 8) {
    const side = s.nomination!.next;
    s = nominate(s, side, [...s.queue].sort((a, b) => b.rating - a.rating)[0].id);
  }
  return s;
}

// ── Happy ───────────────────────────────────────────────────────────

test("every level picks someone on the board", () => {
  const s = snakeDraft("snake-cpu-board");
  for (const level of ["rookie", "starter", "superstar", "legend"] as const) {
    const pick = cpuNominationFor(s, level);
    assert.ok(pick && s.queue.some((p) => p.id === pick.id), level);
  }
});

test("the same position gets the same pick, the one the draft asks the CPU for", () => {
  const s = snakeDraft("snake-cpu-same");
  assert.equal(brainSnakePick(s, "legend")!.id, brainSnakePick(s, "legend")!.id);
  assert.equal(cpuNominationFor(s, "legend")!.id, brainSnakePick(s, "legend")!.id);
});

test("with one pick left, a Legend takes a player who'd beat a far worse one on its roster", () => {
  const s = toLastCpuPick(snakeDraft("snake-cpu-last"));
  assert.equal(s.nomination!.next, "cpu");
  const best = [...s.queue].sort((a, b) => b.rating - a.rating)[0];
  // Put a stand-in nobody would want on the board.
  const dud: Player = { ...best, id: 999_001, name: "Stand-In Dud", rating: 30 };
  const withDud = { ...s, queue: [...s.queue, dud] };
  assert.notEqual(brainSnakePick(withDud, "legend")!.id, dud.id);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("once the draft's done there's nobody to pick", () => {
  let s = snakeDraft("snake-cpu-done");
  while (s.phase === "nominating") s = nominate(s, s.nomination!.next, s.queue[0].id);
  assert.equal(brainSnakePick(s, "legend"), null);
});
