/** teammatePairs: the chemistry groups (two or more) on a roster, with their slots, for the draft board. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { teammatePairs } from "@/domain/draft/chemistry";
import { NO_CHEM, entry, madeUpPlayer, namedRoster } from "../../helpers/draft";

test("a franchise with three players on the roster is listed with its count and slots", () => {
  const roster = namedRoster("Magic Johnson", "Kobe Bryant", "Scottie Pippen", "Kevin Garnett", "Kareem Abdul-Jabbar");
  const pairs = teammatePairs(roster);
  assert.deepEqual(Array.from(pairs.keys()), ["Lakers"]);
  assert.deepEqual(pairs.get("Lakers"), { team: "Lakers", count: 3, slots: [0, 1, 4] });
});

test("the International pool adds country groups, keyed apart from teams", () => {
  const roster = namedRoster("Tony Parker", "Steve Nash", "Giannis Antetokounmpo", "Dirk Nowitzki", "Rudy Gobert");
  assert.deepEqual(teammatePairs(roster, "international").get("country:France"), {
    team: "France",
    count: 2,
    slots: [0, 4],
  });
});

test("countrymen outside the International pool are not a group", () => {
  const roster = namedRoster("Tony Parker", "Steve Nash", "Giannis Antetokounmpo", "Dirk Nowitzki", "Rudy Gobert");
  assert.equal(teammatePairs(roster, "hall-of-fame").size, 0);
});

test("five players from five franchises have no groups", () => {
  assert.equal(teammatePairs(namedRoster(...NO_CHEM)).size, 0);
});

test("an all-empty roster has no groups", () => {
  assert.equal(teammatePairs([null, null, null, null, null]).size, 0);
});

test("players with no first team are left out rather than grouped under a blank team", () => {
  const teamless = () => entry({ ...madeUpPlayer(80, ["SF"]), teams: [] });
  assert.equal(teammatePairs([teamless(), teamless(), null, null, null]).size, 0);
});
