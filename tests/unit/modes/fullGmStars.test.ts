/**
 * designateStars: picks a Full GM roster's Star and two Co-Stars by rating × slot weight.
 * No invalid-input path beyond empty slots and an empty roster (tested): it reads a roster the draft built.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { designateStars } from "@/domain/modes/fullGm";
import type { Roster } from "@/domain/types";
import { entry, gmTeam, madeUpPlayer } from "../../helpers/draft";

test("the Star is the biggest weighted contributor and the next two are Co-Stars", () => {
  const team = gmTeam(80);
  team[2] = entry(madeUpPlayer(95, ["SF"]));
  team[0] = entry(madeUpPlayer(90, ["PG"]));
  team[4] = entry(madeUpPlayer(88, ["C"]));
  assert.deepEqual(designateStars(team), { starIndex: 2, coStarIndices: [0, 4] });
});

test("the best-rated player buried at the end of the bench is not a star", () => {
  const team = gmTeam(80);
  team[2] = entry(madeUpPlayer(95, ["SF"]));
  team[12] = entry(madeUpPlayer(99, ["SF"]));
  const stars = designateStars(team);
  assert.equal(stars.starIndex, 2);
  assert.ok(!stars.coStarIndices.includes(12));
});

test("empty slots are never stars: a starter at 80 outranks a 9th man at 85", () => {
  const team: Roster = Array(13).fill(null);
  team[3] = entry(madeUpPlayer(80, ["PF"]));
  team[8] = entry(madeUpPlayer(85, ["SF"]));
  assert.deepEqual(designateStars(team), { starIndex: 3, coStarIndices: [8] });
});

test("an all-empty roster has no Co-Stars and points the Star at slot 0", () => {
  assert.deepEqual(designateStars(Array(13).fill(null)), { starIndex: 0, coStarIndices: [] });
});
