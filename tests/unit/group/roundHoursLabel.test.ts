// How long each elimination round stays open, as shown (roundHoursLabel,
// src/domain/pvp/groupGauntlet.ts). Sad path: n/a, a label formatter.
// Invalid input: n/a, called with GAUNTLET_ROUND_HOURS_OPTIONS or stored hours.
import assert from "node:assert/strict";
import { test } from "node:test";
import { GAUNTLET_ROUND_HOURS_OPTIONS, roundHoursLabel } from "@/domain/pvp/groupGauntlet";

test("each offered round length reads naturally: an hour, 12 hours, a day", () => {
  assert.deepEqual(GAUNTLET_ROUND_HOURS_OPTIONS.map(roundHoursLabel), ["an hour", "12 hours", "a day"]);
});
