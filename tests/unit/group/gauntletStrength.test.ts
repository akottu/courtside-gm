// A Gauntlet team's strength as the round sees it (gauntletStrength,
// src/domain/pvp/groupGauntlet.ts): lineup strength plus chemistry.
// Sad path: n/a, arithmetic with no refusal case. Invalid input: n/a, rosters come from the draft engine.
import assert from "node:assert/strict";
import { test } from "node:test";
import { gauntletStrength } from "@/domain/pvp/groupGauntlet";
import { teamStrength } from "@/domain/simulation/simulation";
import { madeUpPlayer, rosterOf } from "../../helpers/draft";

const five = (teams: (string | undefined)[]) =>
  rosterOf(["PG", "SG", "SF", "PF", "C"].map((pos, i) => madeUpPlayer(80, [pos], teams[i])));

test("three teammates on one roster score more than their lineup alone: chemistry counts", () => {
  const roster = five(["Same Team", "Same Team", "Same Team", undefined, undefined]);

  assert.ok(gauntletStrength(roster, "all-decades") > teamStrength(roster));
});

test("five players from five franchises score exactly their lineup strength", () => {
  const roster = five([undefined, undefined, undefined, undefined, undefined]);

  assert.equal(gauntletStrength(roster, "all-decades"), teamStrength(roster));
});
