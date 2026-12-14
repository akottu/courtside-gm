/**
 * Action: drawing a player's jersey (jerseyColors, used by PlayerSilhouette,
 * TeamBadge, the share card and the name-color gradients). The first listed
 * team decides the look: its kit for the season (jerseyEras), and for a team with no kits, a rule over its colors
 * that keeps the trim and number readable (also the palette of a team's cosmetics, teamPalette).
 *
 * Sad path: an unknown team with no colors gets the neutral jersey. Invalid input: no team list, or an empty one.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { jerseyColors, teamPalette } from "@/domain/players/jerseyColors";
import { DEFAULT_TEAM_COLORS, TEAM_COLORS } from "@/domain/players/teamColors";

const NEUTRAL = {
  body: DEFAULT_TEAM_COLORS.primary,
  trim: "#FFFFFF",
  number: "#FFFFFF",
  inner: DEFAULT_TEAM_COLORS.secondary,
};

// ── Happy path ────────────────────────────────────────────────────────────────

test("only the first listed team decides the jersey", () => {
  assert.deepEqual(jerseyColors(["Lakers", "Celtics"]), jerseyColors(["Lakers"]));
  assert.notDeepEqual(jerseyColors(["Lakers", "Celtics"]), jerseyColors(["Celtics"]));
});

test("a moved franchise listed as 'SuperSonics/Thunder' wears the first name's jersey", () => {
  assert.deepEqual(jerseyColors(["SuperSonics/Thunder"]), jerseyColors(["SuperSonics"]));
  assert.notDeepEqual(jerseyColors(["SuperSonics/Thunder"]), jerseyColors(["Thunder"]));
});

test("a team with a hand-picked look wears it: the Pistons in blue, though their first team color is red", () => {
  assert.equal(TEAM_COLORS.Pistons.primary, "#C8102E");
  assert.equal(jerseyColors(["Pistons"]).body, "#1D42BA");
});

test("a team without a hand-picked look gets its main color, with its second color as trim and number when that reads", () => {
  // Tams: kelly green with gold, which stands out on green.
  const { primary, secondary } = TEAM_COLORS.Tams;
  assert.deepEqual(teamPalette("Tams"), { body: primary, trim: secondary, number: secondary, inner: "#FFFFFF" });
});

test("a second color that would vanish on the dark card (black) becomes inner piping, with white trim and number", () => {
  const { primary, secondary } = TEAM_COLORS.Blackhawks;
  assert.equal(secondary, "#000000");
  assert.deepEqual(teamPalette("Blackhawks"), {
    body: primary,
    trim: "#FFFFFF",
    number: "#FFFFFF",
    inner: secondary,
  });
});

test("a very dark main color is lifted off the card's near-black", () => {
  // Packers: navy #002B5C.
  const look = teamPalette("Packers");
  assert.notEqual(look.body, TEAM_COLORS.Packers.primary);
  const [r, g, b] = look.body.match(/\d+/g)!.map(Number);
  assert.ok(r > 0x00 && g > 0x2b && b > 0x5c, `lifted towards white: ${look.body}`);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("a team with no kits and no colors wears the neutral jersey with white trim", () => {
  assert.deepEqual(jerseyColors(["Nowhere Nomads"]), NEUTRAL);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("no team list, or an empty one, wears the same neutral jersey", () => {
  assert.deepEqual(jerseyColors(undefined), NEUTRAL);
  assert.deepEqual(jerseyColors([]), NEUTRAL);
});
