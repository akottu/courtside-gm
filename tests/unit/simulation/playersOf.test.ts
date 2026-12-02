/**
 * playersOf: everyone on a set of rosters, empty slots left out (the players
 * a spread is worked out from).
 *
 * No sad path: nothing is refused; empty slots are the edge case tested.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { playersOf } from "@/domain/simulation/luck";
import { madeUpPlayer, rosterOf } from "../../helpers/draft";

// ── Happy ────────────────────────────────────────────────────────────

test("both rosters' players, the first roster's first, in slot order", () => {
  const [a, b, c, d] = [80, 81, 82, 83].map((r) => madeUpPlayer(r, ["SF"]));
  assert.deepEqual(playersOf(rosterOf([a, b]), rosterOf([c, d])), [a, b, c, d]);
});

test("empty slots are left out", () => {
  const [a, b] = [80, 81].map((r) => madeUpPlayer(r, ["SF"]));
  assert.deepEqual(playersOf(rosterOf([null, a, null]), rosterOf([b, null])), [a, b]);
});

// ── Invalid input ────────────────────────────────────────────────────

test("no rosters, or only empty ones, give no players", () => {
  assert.deepEqual(playersOf(), []);
  assert.deepEqual(playersOf([null, null], []), []);
});
