/**
 * Action: an AI GM's saved Playoff Run becomes the series it played, for its
 * rating (runAgainstOneLevel, src/domain/cpu/cpuRating.ts, called by
 * src/domain/pvp/botModes.ts): every round won, then the one lost (none for a
 * champion), all against the one CPU level its run was played at. So a bot's
 * run is rated series by series, like a person's.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { runAgainstOneLevel } from "@/domain/cpu/cpuRating";

// ── Happy path ────────────────────────────────────────────────────────────────

test("out in the semifinals ('1-1'): one series won, then one lost, both against the run's level", () => {
  assert.deepEqual(runAgainstOneLevel("1-1", false, "all-star"), [
    { tier: "all-star", won: true },
    { tier: "all-star", won: false },
  ]);
});

test("a champion ('3-0') won three series and lost none", () => {
  assert.deepEqual(runAgainstOneLevel("3-0", true, "pro"), [
    { tier: "pro", won: true },
    { tier: "pro", won: true },
    { tier: "pro", won: true },
  ]);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("out in the first round ('0-1'): one series, lost", () => {
  assert.deepEqual(runAgainstOneLevel("0-1", false, "rookie"), [{ tier: "rookie", won: false }]);
});

test("lost in the Finals ('2-1'): two won, then the Finals lost", () => {
  assert.deepEqual(
    runAgainstOneLevel("2-1", false, "legend").map((s) => s.won),
    [true, true, false],
  );
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("a result that doesn't start with a number of rounds counts no rounds won", () => {
  assert.deepEqual(runAgainstOneLevel("forfeit", false, "starter"), [{ tier: "starter", won: false }]);
  assert.deepEqual(runAgainstOneLevel("", true, "starter"), []);
});
