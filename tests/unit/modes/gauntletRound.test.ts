// Playing a Gauntlet round (gauntletRoundDraft, applyGauntletMove and
// scoreGauntletRound, src/domain/pvp/groupGauntlet.ts): the server keeps the
// draft and applies one move per request under the round's seed.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { CpuDifficulty } from "@/domain/cpu/cpu";
import type { DraftState } from "@/domain/draft/draft";
import {
  applyGauntletMove,
  gauntletRoundDraft,
  gauntletStrength,
  isGauntletMove,
  scoreGauntletRound,
} from "@/domain/pvp/groupGauntlet";
import { withSeed } from "@/domain/rng";
import { playGauntletRound } from "../../helpers/pvp";

const opening = (seed: string, difficulty: CpuDifficulty = "rookie") =>
  withSeed(seed, () => gauntletRoundDraft({ category: "modern-day", difficulty }));

test("a round opens on a bidding draft against that round's CPU level", () => {
  const d = opening("gnt-open", "all-star");

  assert.equal(d.phase, "bidding");
  assert.ok(d.currentPlayer);
  assert.equal(d.difficulty, "all-star");
});

test("a bid returns every state up to the next decision, ending on the new draft", () => {
  const d = opening("gnt-bid");

  const frames = withSeed("gnt-bid", () => applyGauntletMove(d, { bid: 3 }));

  assert.ok(frames.length >= 2);
  assert.equal(frames[0].phase, "revealing", "the first frame is the bid's reveal");
  assert.equal(frames[0].history.at(-1)!.userBid, 3);
  const last = frames.at(-1)!;
  assert.ok(["bidding", "placing", "done"].includes(last.phase), `stops at a decision, not ${last.phase}`);
});

test("rounds played one request at a time finish with full, legal rosters at the easiest, middle and hardest levels", () => {
  for (const [r, skills] of [
    [1, ["legend"]],
    [4, ["starter"]],
    [7, ["rookie"]],
  ] as [number, CpuDifficulty[]][]) {
    for (const skill of skills) {
      const { draft, log } = playGauntletRound(`gnt-legal-${r}-${skill}`, r, "modern-day", skill);

      assert.equal(draft.phase, "done");
      assert.ok(draft.userRoster.every(Boolean) && draft.cpuRoster.every(Boolean), `round ${r}: rosters full`);
      assert.ok(draft.userBudget >= 0 && draft.cpuBudget >= 0);
      assert.equal(log.round, r);
      assert.equal(log.won, log.userWins === 4);
    }
  }
});

test("every GM in a round gets the same pool and the same CPU; the same decisions give the same result", () => {
  const seed = "same-round-seed";
  const a = playGauntletRound(seed, 4, "all-decades", "starter");
  const b = playGauntletRound(seed, 4, "all-decades", "starter");
  const c = playGauntletRound(seed, 4, "all-decades", "legend");

  assert.deepEqual(a.draft, b.draft);
  assert.deepEqual(a.series, b.series);
  assert.deepEqual(
    c.opening.pool.map((p) => p.id),
    a.opening.pool.map((p) => p.id),
  );
  assert.equal(c.opening.currentPlayer?.id, a.opening.currentPlayer?.id);
  const firstReveal = (o: DraftState) => withSeed(seed, () => applyGauntletMove(o, { bid: 3 }))[0].reveal;
  assert.deepEqual(firstReveal(a.opening), firstReveal(c.opening), "the CPU answers the same first bid the same way");
});

test("a lost round's log records the series score, the loss and the team-strength edge over the CPU", () => {
  // This seed's series is a 2-4 loss, so "won" can't be read off "won some games".
  const { draft, series, log } = playGauntletRound("gnt-score-11", 2, "modern-day", "starter");

  const again = withSeed("gnt-score-11", () => scoreGauntletRound(draft, 2));

  assert.deepEqual(again.series, series);
  assert.deepEqual([log.userWins, log.cpuWins, log.won], [2, 4, false]);
  const edge = gauntletStrength(draft.userRoster, draft.category) - gauntletStrength(draft.cpuRoster, draft.category);
  assert.notEqual(edge, 0);
  assert.equal(log.gap, Number(edge.toFixed(2)), "the edge, rounded to cents");
});

test("a user out of money gets an automatic $0 bid, not a pass", () => {
  const broke = { ...opening("gnt-broke"), userBudget: 0 };

  const [reveal] = withSeed("gnt-broke", () => applyGauntletMove(broke, { pass: true }));

  assert.equal(reveal.reveal?.userPassed, false);
  assert.equal(reveal.reveal?.userBid, 0);
});

test("a slot move while the draft is bidding is refused", () => {
  assert.throws(() => applyGauntletMove(opening("gnt-slot"), { slot: 0 }), /slot isn't open/);
});

test("a bid or pass on a finished draft is refused", () => {
  const { draft } = playGauntletRound("gnt-done", 1, "modern-day", "rookie");

  assert.throws(() => applyGauntletMove(draft, { bid: 0 }), /Nothing to bid on/);
  assert.throws(() => applyGauntletMove(draft, { pass: true }), /Nothing to bid on/);
});

test("a bid over the budget, fractional, negative or NaN is refused", () => {
  const d = opening("gnt-bad-bid");

  for (const bid of [d.userBudget + 1, 1.5, -1, Number.NaN]) {
    assert.throws(() => applyGauntletMove(d, { bid }), /whole number/, `bid ${bid}`);
  }
});

test("only a bid number, a pass or a slot number is a Gauntlet move", () => {
  for (const m of [{ bid: 3 }, { pass: true }, { slot: 2 }]) assert.ok(isGauntletMove(m), JSON.stringify(m));
  for (const m of [null, undefined, 3, "bid", {}, { bid: "3" }, { pass: "yes" }, { slot: null }])
    assert.ok(!isGauntletMove(m), JSON.stringify(m));
});
