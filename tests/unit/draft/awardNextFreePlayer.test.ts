// The end-of-draft free transfers: awardNextFreePlayer (src/domain/draft/draft.ts).
// Once one roster is full, the rest of the line goes to the other side for
// free, one player per call so the CPU game can show each (GameContext,
// useModeDraft, groupGauntlet); the last one ends the draft.
// Invalid input: n/a, it takes the draft engine's own state.
import assert from "node:assert/strict";
import { test } from "node:test";
import { advanceAfterReveal, awardNextFreePlayer, resolveRound, type DraftState } from "@/domain/draft/draft";
import { madeUpPlayer } from "../../helpers/draft";
import { PASS, bid, freshDraft, rosterOf } from "../../helpers/coreCpu";

/** The first free transfer to the user is on screen: the CPU is full and `left` players wait in line. */
function transferring(seed: string, left: number): DraftState {
  const s0 = freshDraft(seed);
  const cpuFour = rosterOf(["PG", "SG", "SF", "PF"].map((pos) => madeUpPlayer(80, [pos])));
  const start: DraftState = { ...s0, queue: s0.queue.slice(0, left + 1), cpuRoster: [...cpuFour, null] };
  const s = advanceAfterReveal(resolveRound(start, PASS, bid(1)));
  assert.equal(s.phase, "auto-awarding");
  return s;
}

// ── Happy ───────────────────────────────────────────────────────────

test("the next player in line goes to the receiving side free, into an open slot, and is logged as a free transfer", () => {
  const s0 = transferring("anfp-next", 3);
  const next = s0.queue[0];
  const s = awardNextFreePlayer(s0);
  assert.equal(s.phase, "auto-awarding");
  assert.deepEqual([s.autoAward?.side, s.autoAward?.player.id], ["user", next.id]);
  const placed = s.userRoster.find((e) => e?.player.id === next.id);
  assert.deepEqual({ paid: placed?.paid, auto: placed?.auto }, { paid: 0, auto: true });
  assert.equal(s.userRoster.filter((e) => e).length, 2);
  assert.equal(s.queue.length, s0.queue.length - 1);
  const logged = s.history.at(-1)!;
  assert.deepEqual(
    [logged.player.id, logged.winner, logged.amountPaid, logged.autoAwarded, logged.round],
    [next.id, "user", 0, true, s0.history.length + 1],
  );
  assert.deepEqual([s.userBudget, s.cpuBudget], [s0.userBudget, s0.cpuBudget]);
});

test("after the last player in line is handed over, the draft ends", () => {
  let s = transferring("anfp-last", 2);
  s = awardNextFreePlayer(s);
  s = awardNextFreePlayer(s);
  assert.equal(s.phase, "auto-awarding");
  const done = awardNextFreePlayer(s);
  assert.deepEqual([done.phase, done.autoAward, done.queue], ["done", null, []]);
  assert.equal(done.userRoster.filter((e) => e).length, 3);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("with no room left on the receiving roster, the draft ends instead of handing anyone over", () => {
  const s0 = transferring("anfp-full", 3);
  const fullUser = rosterOf(["PG", "SG", "SF", "PF", "C"].map((pos) => madeUpPlayer(75, [pos])));
  const s = awardNextFreePlayer({ ...s0, userRoster: fullUser });
  assert.equal(s.phase, "done");
  assert.ok(!s.userRoster.some((e) => e?.player.id === s0.queue[0].id));
});

test("outside the free transfers nothing happens: the same state comes back", () => {
  // A transfer still named but the phase moved on (e.g. the draft is done).
  const moved = { ...transferring("anfp-phase", 2), phase: "done" as const };
  assert.equal(awardNextFreePlayer(moved), moved);
  const noAward = { ...transferring("anfp-none", 2), autoAward: null };
  assert.equal(awardNextFreePlayer(noAward), noAward);
});
