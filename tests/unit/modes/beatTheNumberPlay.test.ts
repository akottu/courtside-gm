// Playing a Beat the Number puzzle (playBeat, beatSeries, toParText,
// beatShare; src/domain/modes/beatTheNumber.ts): five market players play the
// target on the puzzle's own dice; the score is what they cost, against par.
// (Dec 3 is before par moved above the best score, so its par team scores E.)
import assert from "node:assert/strict";
import { test } from "node:test";
import { beatShare, dailyBeatId, makeBeatPuzzle, playBeat, toParText } from "@/domain/modes/beatTheNumber";

const P = makeBeatPuzzle(dailyBeatId("2026-12-03"));
const ids = (n: number[]) => n.map((i) => P.market[i].player.id);
const parIds = P.bestPicks.map((p) => p.player.id);

// ── Happy ────────────────────────────────────────────────────────────

test("a win scores its cost against par, the same every time it's played", () => {
  const r = playBeat(P, parIds)!;
  assert.equal(r.won, true);
  assert.equal(r.toPar, 0);
  assert.deepEqual(playBeat(P, [...parIds].reverse()), r);
});

test("the dearest five cost more than par", () => {
  const r = playBeat(P, ids([0, 1, 2, 3, 4]))!;
  assert.ok(r.cost > P.par);
});

test("golf-style text and the share line", () => {
  assert.equal(toParText(0), "E");
  assert.equal(toParText(3), "+3");
  assert.equal(toParText(-2), "−2");
  const line = beatShare(P, playBeat(P, parIds)!);
  assert.match(line, /^Courtside GM · Beat the Number · 2026-12-03\n⛳ \$\d+ \(E\) · won 4-\d$/);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("the cheapest five lose (par is above the minimum), with no score", () => {
  const cheapest = [...P.market].sort((a, b) => a.price - b.price).slice(0, 5);
  const r = playBeat(
    P,
    cheapest.map((p) => p.player.id),
  )!;
  assert.equal(r.won, false);
  assert.equal(r.toPar, null);
  assert.match(beatShare(P, r), /❌ lost/);
});

// ── Invalid ──────────────────────────────────────────────────────────

test("anything but five different market players is refused", () => {
  assert.equal(playBeat(P, ids([0, 1, 2, 3])), null);
  assert.equal(playBeat(P, ids([0, 1, 2, 3, 3])), null);
  assert.equal(playBeat(P, [...ids([0, 1, 2, 3]), -1]), null);
  const targetId = P.target.find((e) => e)!.player.id;
  assert.equal(playBeat(P, [...ids([0, 1, 2, 3]), targetId]), null);
});
