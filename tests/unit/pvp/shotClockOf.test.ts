// A live match's seconds per bid (shotClockOf, src/domain/pvp/pvp.ts): one of
// the offered shot clocks, else the 24-second default.
// Sad path: n/a, no refusal case.
import assert from "node:assert/strict";
import { test } from "node:test";
import { LIVE_BID_SECONDS, shotClockOf } from "@/domain/pvp/pvp";

test("each offered shot clock (12, 24, 45 seconds) is used as stored", () => {
  assert.deepEqual(
    [12, 24, 45].map((s) => shotClockOf({ shot_clock: s })),
    [12, 24, 45],
  );
});

test("no stored shot clock uses the 24-second default", () => {
  assert.equal(shotClockOf({ shot_clock: null }), LIVE_BID_SECONDS);
  assert.equal(shotClockOf({}), 24);
});

test("a stored shot clock that isn't offered (5, 0, 1000, '45') falls back to the default", () => {
  for (const s of [5, 0, 1000, "45" as unknown as number]) assert.equal(shotClockOf({ shot_clock: s }), 24, String(s));
});
