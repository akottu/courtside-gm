// Rounds a legacy Gauntlet GM has cleared (roundsCleared, src/domain/pvp/groupGauntlet.ts): series won.
// Sad path: n/a, a count with no refusal case. Invalid input: n/a, it takes only the server's stored entries.
import assert from "node:assert/strict";
import { test } from "node:test";
import { roundsCleared } from "@/domain/pvp/groupGauntlet";
import { gauntletEntry } from "../../helpers/pvp";

test("only series won count: two wins then a loss is two rounds cleared", () => {
  assert.equal(roundsCleared(gauntletEntry("a", [{}, {}, { won: false }])), 2);
  assert.equal(roundsCleared(gauntletEntry("b", [])), 0);
});
