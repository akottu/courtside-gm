/**
 * Action: a team name from the player data becomes its colors (colorsForTeam,
 * reached through colorsForPlayer and jerseyColors). A franchise's move or
 * rename ("SuperSonics/Thunder") takes the first name's colors.
 *
 * Sad path: a team with no colors gets the neutral slate. Invalid input: no
 * team or an empty name.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { colorsForTeam, DEFAULT_TEAM_COLORS, TEAM_COLORS } from "@/domain/players/teamColors";

// ── Happy path ────────────────────────────────────────────────────────────────

test("a current team gets its own colors", () => {
  assert.deepEqual(colorsForTeam("Celtics"), TEAM_COLORS.Celtics);
});

test("'SuperSonics/Thunder' gets the SuperSonics' colors, not the Thunder's", () => {
  assert.deepEqual(colorsForTeam("SuperSonics/Thunder"), TEAM_COLORS.SuperSonics);
  assert.notDeepEqual(colorsForTeam("SuperSonics/Thunder"), TEAM_COLORS.Thunder);
});

test("spaces around a team name are ignored", () => {
  assert.deepEqual(colorsForTeam(" Celtics "), TEAM_COLORS.Celtics);
  assert.deepEqual(colorsForTeam("Bobcats / Hornets"), TEAM_COLORS.Bobcats);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("a team with no colors (a movie team) gets the neutral slate", () => {
  assert.deepEqual(colorsForTeam("Flint Tropics"), DEFAULT_TEAM_COLORS);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("no team, an empty name and a wrong-case name get the neutral slate", () => {
  for (const t of [undefined, "", "celtics"]) assert.deepEqual(colorsForTeam(t), DEFAULT_TEAM_COLORS, String(t));
});
