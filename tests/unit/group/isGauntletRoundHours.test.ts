// Checking a requested elimination round length (isGauntletRoundHours,
// src/domain/pvp/groupGauntlet.ts): server/groupOps.ts accepts the request
// body's hours only if this passes, else it uses the default (a day).
// Sad path: n/a, a type guard; every refusal is malformed input.
import assert from "node:assert/strict";
import { test } from "node:test";
import { isGauntletRoundHours } from "@/domain/pvp/groupGauntlet";

test("each offered round length (an hour, 12 hours, a day) is accepted", () => {
  assert.deepEqual(
    [1, 12, 24].map((h) => isGauntletRoundHours(h)),
    [true, true, true],
  );
});

test("a length that isn't offered, a string, a fraction, NaN, null or nothing is refused", () => {
  for (const h of [0, 2, 48, 168, -24, 24.5, Number.NaN, "24", null, undefined, { hours: 24 }])
    assert.equal(isGauntletRoundHours(h), false, String(h));
});
