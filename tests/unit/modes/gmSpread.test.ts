/**
 * gmSpread: the spread for a Full GM series, the best thirteen that both
 * rosters' players make (as a Full GM roster, Star and Co-Stars counted)
 * against the rest. Facilities aren't part of it.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { gmSpread } from "@/domain/modes/fullGm";
import { LUCK } from "@/domain/simulation/luck";
import { madeUpPlayer, rosterOf } from "../../helpers/draft";
import { gmThirteen } from "../../helpers/coreSim";

// ── Happy ────────────────────────────────────────────────────────────

test("a thirteen of 90s against a thirteen of 70s allows a 20-point spread", () => {
  assert.equal(gmSpread(gmThirteen(90), gmThirteen(70)), 20);
});

test("the best thirteen is picked from both rosters, not taken as drafted", () => {
  const user = gmThirteen(90);
  const cpu = gmThirteen(70);
  // Swap three 90s for three 70s: the best thirteen is still all the 90s.
  const mixedUser = [...cpu.slice(0, 3), ...user.slice(3)];
  const mixedCpu = [...user.slice(0, 3), ...cpu.slice(3)];
  assert.equal(gmSpread(mixedUser, mixedCpu), 20);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a few players split into two small teams: the best against the rest", () => {
  const user = rosterOf([madeUpPlayer(90, ["PG"]), madeUpPlayer(70, ["SG"])]);
  const cpu = rosterOf([madeUpPlayer(70, ["PG"]), madeUpPlayer(90, ["SG"])]);
  assert.equal(gmSpread(user, cpu), 20);
});

// ── Invalid input ────────────────────────────────────────────────────

test("two empty rosters count as the minimum spread", () => {
  assert.equal(gmSpread(Array(13).fill(null), Array(13).fill(null)), LUCK.minSpread);
});
