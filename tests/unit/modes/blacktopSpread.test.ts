/**
 * blacktopSpread: the spread for a Blacktop game, the best three that both
 * rosters' players make (seated Guard, Wing, Big as well as they can be)
 * against the other three. The luck curve's minimum spread is applied later,
 * by luckWinProbability, not here.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { blacktopSpread } from "@/domain/modes/blacktop";
import { LUCK } from "@/domain/simulation/luck";
import { blacktopTeam, madeUpPlayer, rosterOf } from "../../helpers/draft";

// ── Happy ────────────────────────────────────────────────────────────

test("a three of 90s against a three of 70s allows a 20-point spread", () => {
  assert.equal(blacktopSpread(blacktopTeam(90), blacktopTeam(70)), 20);
});

test("the best three is picked from both rosters, not taken as drafted", () => {
  const user = rosterOf([madeUpPlayer(90, ["PG"]), madeUpPlayer(70, ["SF"]), madeUpPlayer(90, ["C"])]);
  const cpu = rosterOf([madeUpPlayer(70, ["PG"]), madeUpPlayer(90, ["SF"]), madeUpPlayer(70, ["C"])]);
  assert.equal(blacktopSpread(user, cpu), 20);
});

test("the best three pays its position penalties: three 90 guards seat at 90, 88 and 85", () => {
  const guards = rosterOf([90, 90, 90].map((r) => madeUpPlayer(r, ["PG"])));
  assert.equal(blacktopSpread(guards, blacktopTeam(70)), (90 + 88 + 85) / 3 - 70);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("six equal players allow no spread at all (0, not the luck curve's minimum)", () => {
  assert.equal(blacktopSpread(blacktopTeam(80), blacktopTeam(80)), 0);
});

// ── Invalid input ────────────────────────────────────────────────────

test("two empty rosters count as the minimum spread", () => {
  assert.equal(blacktopSpread([null, null, null], [null, null, null]), LUCK.minSpread);
});
