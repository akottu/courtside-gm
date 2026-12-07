// Who wins a Beat the Number try from Dec 8 (beatWins, beatSeries, playBeat;
// src/domain/modes/beatTheNumber.ts): the five with the higher team score, as
// in The Cut. The best-of-7 is still played for the box score and always
// agrees. Days before Dec 8 keep the dice.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  BTN_ROSTER,
  BTN_RULES_FROM,
  dailyBeatId,
  makeBeatPuzzle,
  playBeat,
  practiceBeatId,
  scoreDecides,
  type BeatPuzzle,
} from "@/domain/modes/beatTheNumber";
import { perfectScore, type PricedPlayer } from "@/domain/modes/perfectTeam";

/** Every five on the market with its team score. */
function fives(p: BeatPuzzle): { ids: number[]; score: number }[] {
  const out: { ids: number[]; score: number }[] = [];
  const pick: PricedPlayer[] = [];
  const walk = (start: number) => {
    if (pick.length === BTN_ROSTER) {
      out.push({ ids: pick.map((x) => x.player.id), score: perfectScore(pick, p.pool) });
      return;
    }
    for (let i = start; i < p.market.length; i++) {
      pick.push(p.market[i]);
      walk(i + 1);
      pick.pop();
    }
  };
  walk(0);
  return out;
}

const NEW = [makeBeatPuzzle(dailyBeatId(BTN_RULES_FROM)), makeBeatPuzzle(practiceBeatId(0.42))];

// ── Happy ────────────────────────────────────────────────────────────

test("every five that outscores the target wins, and its series says so", () => {
  for (const p of NEW) {
    const better = fives(p).filter((f) => f.score > p.targetScore);
    assert.ok(better.length > 0, p.id);
    for (const f of better.filter((_, i) => i % 25 === 0)) {
      const r = playBeat(p, f.ids)!;
      assert.equal(r.won, true, `${p.id}: ${f.score} > ${p.targetScore}`);
      assert.equal(r.series.winner, "user");
      assert.ok(r.series.userWins > r.series.cpuWins);
    }
  }
});

test("the same five get the same series every time", () => {
  const p = NEW[1];
  const f = fives(p).find((x) => x.score > p.targetScore)!;
  assert.deepEqual(playBeat(p, f.ids), playBeat(p, [...f.ids].reverse()));
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a five that isn't better loses with no score, and its series is a loss", () => {
  for (const p of NEW) {
    const worse = fives(p).filter((f) => f.score <= p.targetScore);
    assert.ok(worse.length > 0, p.id);
    for (const f of worse.filter((_, i) => i % 25 === 0)) {
      const r = playBeat(p, f.ids)!;
      assert.equal(r.won, false, `${p.id}: ${f.score} <= ${p.targetScore}`);
      assert.equal(r.toPar, null);
      assert.equal(r.series.winner, "cpu");
    }
  }
});

test("days before Dec 8 keep the dice: some better fives still lost there", () => {
  const old = makeBeatPuzzle(dailyBeatId("2026-12-03"));
  assert.equal(scoreDecides(old.id), false);
  assert.equal(scoreDecides(NEW[0].id), true);
  const upset = fives(old).some((f) => f.score > old.targetScore && !playBeat(old, f.ids)!.won);
  assert.ok(upset, "on the old rules a better five can lose on the dice");
});
