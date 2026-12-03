/** blacktopTeamStrength: a Blacktop three's strength for the sim (average after penalties, plus chemistry). */
import assert from "node:assert/strict";
import { test } from "node:test";
import { blacktopTeamStrength } from "@/domain/modes/blacktop";
import { blacktopTeam, madeUpPlayer, rosterOf } from "../../helpers/draft";

test("three players in natural slots are as strong as their average rating", () => {
  const roster = rosterOf([madeUpPlayer(90, ["PG"]), madeUpPlayer(80, ["SF"]), madeUpPlayer(70, ["C"])]);
  assert.equal(blacktopTeamStrength(roster), 80);
});

test("teammates add the chemistry boost", () => {
  const roster = rosterOf([
    madeUpPlayer(80, ["PG"], "Same"),
    madeUpPlayer(80, ["SF"], "Same"),
    madeUpPlayer(80, ["C"]),
  ]);
  assert.ok(Math.abs(blacktopTeamStrength(roster) - (80 + 4 / 3)) < 1e-9);
});

test("players out of position lose their penalty: big and guard swapped drop 85 to 85 − 10/3", () => {
  const p = blacktopTeam(85).map((e) => e!.player);
  const flipped = rosterOf([p[2], p[1], p[0]]);
  assert.ok(Math.abs(blacktopTeamStrength(flipped) - (85 - 10 / 3)) < 1e-9);
});

test("empty slots are left out of the average", () => {
  assert.equal(blacktopTeamStrength(rosterOf([madeUpPlayer(84, ["PG"]), null, null])), 84);
});

test("an all-empty roster has no strength", () => {
  assert.equal(blacktopTeamStrength([null, null, null]), 0);
});
