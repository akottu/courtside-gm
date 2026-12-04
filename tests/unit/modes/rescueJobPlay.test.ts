// Playing a Rescue Job (rescueBid, canMove, rescueAdvance, rescueSettle,
// rescueMoves, rescueReplay, rescueSeries, rescueTeamScore, rescueShare;
// src/domain/modes/rescueJob.ts): every step is seeded by the puzzle, so a
// try replays from its bids alone, the same way the server checks it.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { DraftState } from "@/domain/draft/draft";
import { seedBrowserGame } from "@/domain/rng";
import {
  canMove,
  makeRescuePuzzle,
  rescueAdvance,
  rescueBestLine,
  rescueBid,
  rescueMoves,
  rescueReplay,
  rescueSeries,
  rescueSettle,
  rescueShare,
  rescueTeamScore,
  RESCUE_PASS,
} from "@/domain/modes/rescueJob";

const P = makeRescuePuzzle("d~2026-12-03");
const best = rescueBestLine(P)!;
const bestMoves = rescueMoves(best);

/** A try one step at a time, the way the draft screen runs it (each reveal and free player its own step). */
function stepByStep(moves: number[]): DraftState {
  let s = P.start;
  for (const m of moves) {
    while (s.phase === "revealing" || s.phase === "auto-awarding") s = rescueAdvance(P, s);
    s = rescueBid(P, s, m)!;
  }
  while (s.phase === "revealing" || s.phase === "auto-awarding") s = rescueAdvance(P, s);
  return s;
}

// ── Happy ────────────────────────────────────────────────────────────

test("a try replays from its moves to the same finished draft, played step by step or all at once", () => {
  const replayed = rescueReplay(P, bestMoves)!;
  assert.equal(replayed.phase, "done");
  assert.deepEqual(replayed, best);
  assert.deepEqual(stepByStep(bestMoves), best);
  assert.deepEqual(rescueMoves(replayed), bestMoves);
});

test("the page's own seed doesn't change a step", () => {
  seedBrowserGame("something else entirely");
  try {
    assert.deepEqual(rescueReplay(P, bestMoves), best);
  } finally {
    seedBrowserGame(null);
  }
});

test("the series is the puzzle's own: the same draft always plays the same series", () => {
  const a = rescueSeries(P, best);
  assert.deepEqual(rescueSeries(P, rescueReplay(P, bestMoves)!), a);
  assert.equal(a.winner, "user");
});

test("passing on everyone finishes the draft (the free players fill your roster) and loses", () => {
  let s = rescueSettle(P, P.start);
  const moves: number[] = [];
  while (s.phase === "bidding") {
    moves.push(RESCUE_PASS);
    s = rescueSettle(P, rescueBid(P, s, RESCUE_PASS)!);
  }
  assert.equal(s.phase, "done");
  assert.equal(s.userRoster.every(Boolean) && s.cpuRoster.every(Boolean), true);
  assert.deepEqual(rescueReplay(P, moves), s);
  assert.notEqual(rescueSeries(P, s).winner, "user");
});

test("team scores and the share line", () => {
  const score = rescueTeamScore(best.userRoster, P.pool);
  assert.ok(score > 0);
  assert.match(
    rescueShare(P, rescueSeries(P, best), score),
    /^Courtside GM · Rescue Job · 2026-12-03\n🛟 Rescued · won 4-\d · team \d+\.\d$/,
  );
});

// ── Sad ──────────────────────────────────────────────────────────────

test("moves that stop short of the end don't make a finished try", () => {
  assert.equal(rescueReplay(P, bestMoves.slice(0, -1)), null);
});

test("moves past the end aren't a try", () => {
  assert.equal(rescueReplay(P, [...bestMoves, 0]), null);
});

// ── Invalid ──────────────────────────────────────────────────────────

test("a bid you can't afford, a negative one or a fraction isn't a move", () => {
  const s = P.start;
  assert.equal(canMove(s, s.userBudget), true);
  assert.equal(canMove(s, RESCUE_PASS), true);
  for (const m of [s.userBudget + 1, -2, 1.5, Number.NaN]) {
    assert.equal(canMove(s, m), false, String(m));
    assert.equal(rescueBid(P, s, m), null);
  }
  assert.equal(rescueReplay(P, [s.userBudget + 1]), null);
});

test("no move while nobody's up for bid", () => {
  const revealing = rescueBid(P, P.start, 0)!;
  assert.equal(revealing.phase, "revealing");
  assert.equal(rescueBid(P, revealing, 0), null);
});
