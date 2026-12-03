// The round a legacy Gauntlet GM plays next (nextRound, src/domain/pvp/groupGauntlet.ts):
// one past the rounds they've cleared, or none once their run is over.
// Invalid input: n/a, it takes only the server's stored entries.
import assert from "node:assert/strict";
import { test } from "node:test";
import { nextRound } from "@/domain/pvp/groupGauntlet";
import { gauntletEntry } from "../../helpers/pvp";

test("a GM who has cleared three rounds plays round 4; a new GM plays round 1", () => {
  assert.equal(nextRound(gauntletEntry("a", [{}, {}, {}])), 4);
  assert.equal(nextRound(gauntletEntry("b", [])), 1);
});

test("a GM who lost a series or cleared all seven has no next round", () => {
  assert.equal(nextRound(gauntletEntry("out", [{}, { won: false }])), null);
  assert.equal(
    nextRound(
      gauntletEntry(
        "cleared",
        Array.from({ length: 7 }, () => ({})),
      ),
    ),
    null,
  );
});
