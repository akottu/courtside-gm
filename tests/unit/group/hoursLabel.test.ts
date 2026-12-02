// How long a legacy Gauntlet's runs stay open, as shown (hoursLabel, src/domain/pvp/groupGauntlet.ts;
// group page and Online setup). Sad path: n/a, a label formatter.
// Invalid input: n/a, called with GAUNTLET_HOURS_OPTIONS or stored hours.
import assert from "node:assert/strict";
import { test } from "node:test";
import { GAUNTLET_HOURS_OPTIONS, hoursLabel } from "@/domain/pvp/groupGauntlet";

test("each offered length reads naturally: 24 hours, 48 hours, 1 week", () => {
  assert.deepEqual(GAUNTLET_HOURS_OPTIONS.map(hoursLabel), ["24 hours", "48 hours", "1 week"]);
});

test("whole weeks past one read in weeks; anything else in hours", () => {
  assert.equal(hoursLabel(336), "2 weeks");
  assert.equal(hoursLabel(200), "200 hours");
});
