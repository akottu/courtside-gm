// Which finished Higher or Lower runs count toward the player's best
// (countsTowardBest, src/domain/modes/higherLower.ts): saved runs only. Every
// endless run is saved; of the day's run, only the first try. The server's
// answer decides when there is one, since it knows about tries in other browsers.
// Invalid input: n/a, the hook passes booleans it computed itself.
import assert from "node:assert/strict";
import { test } from "node:test";
import { countsTowardBest } from "@/domain/modes/higherLower";

// ── Happy ────────────────────────────────────────────────────────────

test("an endless run counts, whether or not the day's run was played here", () => {
  assert.equal(countsTowardBest(false, false, null), true);
  assert.equal(countsTowardBest(false, false, true), true);
});

test("the first try at the day's run counts", () => {
  assert.equal(countsTowardBest(true, false, null), true);
  assert.equal(countsTowardBest(true, false, true), true);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a retry at the day's run in the same browser doesn't count", () => {
  assert.equal(countsTowardBest(true, true, null), false);
});

test("a run the server didn't save doesn't count, even if this browser hadn't played the day's run", () => {
  assert.equal(countsTowardBest(true, false, false), false);
});

test("the server saving a run counts it, whatever this browser remembers", () => {
  assert.equal(countsTowardBest(true, true, true), true);
});
