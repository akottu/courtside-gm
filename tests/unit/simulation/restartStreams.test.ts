// Replaying streams from the start: restartStreams (src/domain/rng.ts). The
// series restarts its streams so the same two lineups always play the same
// series, however many were simulated before (simulation, Blacktop, Full GM, X-Factor).
// Invalid input: n/a, the prefix comes from code constants.
import assert from "node:assert/strict";
import { test } from "node:test";
import { random, restartStreams, withSeed } from "@/domain/rng";

// ── Happy ───────────────────────────────────────────────────────────

test("every stream under the prefix starts over, so its draws repeat from the first", () => {
  withSeed("rs", () => {
    const first = [random("sim:g1"), random("sim:g1"), random("sim:g2")];
    restartStreams("sim");
    assert.deepEqual([random("sim:g1"), random("sim:g1"), random("sim:g2")], first);
  });
});

// ── Sad ─────────────────────────────────────────────────────────────

test("streams outside the prefix carry on where they were, even ones that start alike", () => {
  // Expected: the second draw of each, as if nothing had been restarted.
  const draws = () => [random("pool"), random("simple")];
  const expected = withSeed("rs-other", () => (draws(), draws()));
  const actual = withSeed("rs-other", () => {
    draws();
    restartStreams("sim:");
    return draws();
  });
  assert.deepEqual(actual, expected);
});

test("a prefix nothing matches changes nothing, and with no seed set it does nothing", () => {
  const expected = withSeed("rs-none", () => (random("sim:g1"), random("sim:g1")));
  const actual = withSeed("rs-none", () => {
    random("sim:g1");
    restartStreams("zzz");
    return random("sim:g1");
  });
  assert.equal(actual, expected);
  assert.doesNotThrow(() => restartStreams("sim"));
});
