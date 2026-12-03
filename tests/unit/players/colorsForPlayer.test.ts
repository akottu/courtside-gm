/**
 * Action: a player's colors come from the first team he's listed with
 * (colorsForPlayer, used by jerseyColors for teams without a hand-picked look).
 *
 * Sad path: a first team with no colors gets the neutral slate, even if a later
 * team has colors. Invalid input: no team list, or an empty one.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { colorsForPlayer, DEFAULT_TEAM_COLORS, TEAM_COLORS } from "@/domain/players/teamColors";
import { uncoloredTeam } from "../../helpers/players";

// ── Happy path ────────────────────────────────────────────────────────────────

test("a player's colors are his first team's", () => {
  assert.deepEqual(colorsForPlayer(["Heat", "Lakers"]), TEAM_COLORS.Heat);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("a first team with no colors gives the neutral slate, not a later team's colors", () => {
  assert.deepEqual(colorsForPlayer([uncoloredTeam(), "Lakers"]), DEFAULT_TEAM_COLORS);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("no team list, or an empty one, gives the neutral slate", () => {
  assert.deepEqual(colorsForPlayer(undefined), DEFAULT_TEAM_COLORS);
  assert.deepEqual(colorsForPlayer([]), DEFAULT_TEAM_COLORS);
});
