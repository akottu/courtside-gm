/** gmTeamStrength: a Full GM roster's strength (slot- and star-weighted ratings after penalties, plus chemistry). */
import assert from "node:assert/strict";
import { test } from "node:test";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { gmTeamStrength } from "@/domain/modes/fullGm";
import type { Roster } from "@/domain/types";
import { entry, gmTeam, madeUpPlayer, rosterOf } from "../../helpers/draft";

test("a roster of equal players in position is as strong as their rating", () => {
  const roster = rosterOf(["PG", "SG", "SF", "PF", "C"].map((p) => madeUpPlayer(80, [p])));
  assert.ok(Math.abs(gmTeamStrength([...roster, ...Array(8).fill(null)]) - 80) < 1e-9);
});

test("a slot's weight counts: a 95 as 6th man lifts the team more than the same 95 as 13th man", () => {
  const starters = rosterOf(["PG", "SG", "SF", "PF", "C"].map((p) => madeUpPlayer(80, [p])));
  const sixth: Roster = [...starters, ...Array(8).fill(null)];
  const thirteenth: Roster = [...starters, ...Array(8).fill(null)];
  const star = madeUpPlayer(95, ["SF"]);
  sixth[5] = entry(star);
  thirteenth[12] = entry(star);
  assert.ok(
    gmTeamStrength(sixth) > gmTeamStrength(thirteenth) + 0.5,
    `${gmTeamStrength(sixth)} vs ${gmTeamStrength(thirteenth)}`,
  );
});

test("two teammates add the chemistry boost to the team's strength", () => {
  const apart = gmTeam(85);
  const together = [...apart];
  together[0] = entry({ ...apart[0]!.player, teams: ["Same"] });
  together[1] = entry({ ...apart[1]!.player, teams: ["Same"] });
  assert.ok(Math.abs(gmTeamStrength(together) - gmTeamStrength(apart) - chemistryBoost(together)) < 1e-9);
  assert.ok(chemistryBoost(together) > 0);
});

test("the Star counts double: one 98 among 80s lifts the team more than an average would", () => {
  const roster: Roster = [
    ...rosterOf(["PG", "SG", "SF", "PF", "C"].map((p) => madeUpPlayer(80, [p]))),
    ...Array(8).fill(null),
  ];
  roster[0] = entry(madeUpPlayer(98, ["PG"]));
  // Weights: Star 2, two Co-Stars 1.5, two starters 1 → (98·2 + 80·5) / 7.
  assert.ok(Math.abs(gmTeamStrength(roster) - (98 * 2 + 80 * 5) / 7) < 1e-9);
});

test("a starter out of position drags the team down", () => {
  const natural = gmTeam(85);
  const swapped = [...natural];
  [swapped[0], swapped[4]] = [natural[4], natural[0]];
  assert.ok(gmTeamStrength(swapped) < gmTeamStrength(natural));
});

test("an all-empty roster has no strength", () => {
  assert.equal(gmTeamStrength(Array(13).fill(null)), 0);
});
