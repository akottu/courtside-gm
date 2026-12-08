// You Cut, I Choose (src/domain/modes/cutAndChoose.ts, the moves in src/domain/draft/draft.ts):
// the cutter puts five of the ten in Team A, the chooser names any player and takes his
// team, the cutter gets the other, and the draft's done. No money.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createModeDraft, nominate, nominatable, type DraftState } from "@/domain/draft/draft";
import { CUT_TEAM_SIZE, cutStage, cutTeams, cutTeamScore, startCutDraft } from "@/domain/modes/cutAndChoose";
import { drawPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";
import type { Side } from "@/domain/types";

function cutDraft(seed: string, cutter: Side): DraftState {
  return withSeed(seed, () =>
    startCutDraft(
      createModeDraft({ category: "hall-of-fame", pool: drawPool("hall-of-fame"), difficulty: "starter" }),
      cutter,
    ),
  );
}

/** The cutter puts the board's first five (as dealt) in Team A. */
function cutFirstFive(s: DraftState): DraftState {
  const cutter = s.cut!.cutter;
  return s.queue.slice(0, CUT_TEAM_SIZE).reduce((d, p) => nominate(d, cutter, p.id), s);
}

const ids = (players: { id: number }[]) => players.map((p) => p.id).sort((a, b) => a - b);
const rosterIds = (roster: DraftState["userRoster"]) => ids(roster.filter(Boolean).map((e) => e!.player));

// ── Happy ───────────────────────────────────────────────────────────

test("a fresh draft: no money, the cutter on the clock, all ten on the board", () => {
  const s = cutDraft("cut-fresh", "user");
  assert.equal(cutStage(s), "cutting");
  assert.equal(s.nomination!.next, "user");
  assert.deepEqual([s.userBudget, s.cpuBudget], [0, 0]);
  assert.equal(s.queue.length, 10);
});

test("five in Team A and it's the chooser's turn", () => {
  const s = cutFirstFive(cutDraft("cut-five", "user"));
  assert.equal(cutStage(s), "choosing");
  assert.equal(s.nomination!.next, "cpu");
  const { a, b } = cutTeams(s);
  assert.deepEqual([a.length, b.length], [CUT_TEAM_SIZE, CUT_TEAM_SIZE]);
});

test("the chooser names a Team B player: Team B is theirs, Team A the cutter's, and the draft's done", () => {
  const s = cutFirstFive(cutDraft("cut-take-b", "user"));
  const { a, b } = cutTeams(s);

  const done = nominate(s, "cpu", b[2].id);

  assert.equal(done.phase, "done");
  assert.deepEqual(rosterIds(done.cpuRoster), ids(b));
  assert.deepEqual(rosterIds(done.userRoster), ids(a));
  assert.ok([...done.userRoster, ...done.cpuRoster].every((e) => e!.paid === 0 && e!.picked));
  assert.deepEqual(ids(cutTeams(done).a), ids(a), "the split is kept once the draft's done");
});

test("a team's score counts best spots and chemistry, the same as the series", () => {
  const s = cutFirstFive(cutDraft("cut-score", "cpu"));
  const { a } = cutTeams(s);
  const done = nominate(s, "user", a[0].id);
  assert.ok(
    Math.abs(
      cutTeamScore(done, a) -
        cutTeamScore(
          done,
          done.userRoster.map((e) => e!.player),
        ),
    ) < 1e-9,
  );
});

// ── Sad ─────────────────────────────────────────────────────────────

test("the chooser can't move while the cutter is cutting, and the cutter can't choose", () => {
  const s = cutDraft("cut-turns", "user");
  assert.equal(nominate(s, "cpu", s.queue[0].id), s);
  const split = cutFirstFive(s);
  assert.equal(nominate(split, "user", split.queue[0].id), split);
});

// ── Invalid input ───────────────────────────────────────────────────

test("a player already in Team A can't go in again, and one off the board can't be named", () => {
  const s = cutDraft("cut-invalid", "user");
  const one = nominate(s, "user", s.queue[0].id);
  assert.ok(!nominatable(one).some((p) => p.id === s.queue[0].id));
  assert.equal(nominate(one, "user", s.queue[0].id), one);
  assert.equal(nominate(one, "user", -1), one);
});
