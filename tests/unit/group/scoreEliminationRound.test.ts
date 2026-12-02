// An elimination Gauntlet draft's result (scoreEliminationRound,
// src/domain/pvp/groupGauntlet.ts): no series is played; the team score
// (chemistry included) and the money left are the whole result, and the
// server records this log line for the round.
// Sad path: n/a, every finished draft gets a log line. Invalid input: n/a, it takes only the server's finished draft.
import assert from "node:assert/strict";
import { test } from "node:test";
import { gauntletStrength, scoreEliminationRound } from "@/domain/pvp/groupGauntlet";
import { playGauntletRound, spentPlusLeft } from "../../helpers/pvp";
import { STARTING_BUDGET } from "@/domain/types";

// Seeds picked so both teams have chemistry (seed "e": +0.8 each) and so the raw
// score has float noise (seed "a": 70.6 + 0.8 = 71.39999999999999).
const { draft } = playGauntletRound("e", 2, "all-decades", "all-star");
const noisy = playGauntletRound("a", 2, "all-decades", "all-star").draft;

test("a finished round logs the team score with chemistry, the edge over the CPU's (chemistry too), and the money left", () => {
  const log = scoreEliminationRound(draft, 2);

  assert.equal(log.round, 2);
  assert.equal(log.score, Number(gauntletStrength(draft.userRoster, "all-decades").toFixed(2)));
  assert.ok(Math.abs(log.gap - (log.score! - gauntletStrength(draft.cpuRoster, "all-decades"))) < 0.011);
  assert.equal(log.moneyLeft, draft.userBudget);
  assert.equal(spentPlusLeft(draft.userRoster, log.moneyLeft!), STARTING_BUDGET);
});

test("the score is stored rounded to cents, without float noise: 71.4, not 71.39999999999999", () => {
  assert.equal(scoreEliminationRound(noisy, 2).score, 71.4);
});

test("the log line counts as playing the round, with no series (0-0), even for a team weaker than the CPU's", () => {
  const weaker = { ...draft, userRoster: draft.cpuRoster, cpuRoster: draft.userRoster };
  const mine = scoreEliminationRound(draft, 2);
  const theirs = scoreEliminationRound(weaker, 2);
  assert.ok(mine.gap * theirs.gap < 0, "fixture: one of the two teams is weaker");

  for (const log of [mine, theirs])
    assert.deepEqual([log.won, log.userWins, log.cpuWins, log.forfeit], [true, 0, 0, undefined]);
});

test("swapping the two rosters turns the edge around: the CPU's team scores the old score minus the old edge", () => {
  const mine = scoreEliminationRound(draft, 2);
  const swapped = scoreEliminationRound({ ...draft, userRoster: draft.cpuRoster, cpuRoster: draft.userRoster }, 2);

  assert.ok(Math.abs(swapped.gap + mine.gap) < 0.011);
  assert.ok(Math.abs(swapped.score! - (mine.score! - mine.gap)) < 0.011);
});
