// The CPU tier for a legacy Gauntlet round (tierOf, src/domain/pvp/groupGauntlet.ts):
// round 1 is Rookie, round 7 Legend, one tier per round. Rounds outside 1-7 are clamped.
// Sad path: n/a, a lookup with no refusal case.
import assert from "node:assert/strict";
import { test } from "node:test";
import { tierOf } from "@/domain/pvp/groupGauntlet";

test("rounds 1 to 7 climb one tier each, from Rookie to Legend", () => {
  assert.deepEqual(
    [1, 2, 3, 4, 5, 6, 7].map((r) => tierOf(r).difficulty),
    ["rookie", "pro", "starter", "all-star", "superstar", "hall-of-fame", "legend"],
  );
});

test("a round below 1 plays Rookie and a round past 7 plays Legend", () => {
  assert.deepEqual(
    [0, -3, 8, 99].map((r) => tierOf(r).difficulty),
    ["rookie", "rookie", "legend", "legend"],
  );
});
