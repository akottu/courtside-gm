/**
 * Action: the color of each letter of a name drawn letter by letter (nameLetters, src/domain/progression/
 * nameColors.ts; NameText draws it): a Premium name at tier I takes its colors in turn, a team name at tier I its
 * first two.
 *
 * Sad path: any other name or tier is one style (null). Invalid input: no or an unknown color.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { NAME_COLORS, nameLetters } from "@/domain/progression/nameColors";

const [red, orange, yellow] = NAME_COLORS.inferno.colors;

// ── Happy path ────────────────────────────────────────────────────────────────

test("a Premium name at tier I colors its letters in turn, starting over after its last color", () => {
  assert.deepEqual(nameLetters("inferno", 1, "siddyb"), [red, orange, yellow, red, orange, yellow]);
});

test("a five-color gradient (Prism) uses all five before starting over", () => {
  const prism = NAME_COLORS.PRISM.colors;
  assert.deepEqual(nameLetters("PRISM", 1, "abcdefg"), [...prism, prism[0], prism[1]]);
});

test("a team name at tier I alternates its first two colors, never its third", () => {
  const [gold, purple] = NAME_COLORS.LAL.colors;
  assert.deepEqual(nameLetters("LAL", 1, "Kobe"), [gold, purple, gold, purple]);
});

test("a space doesn't use up a color: the next letter takes the next one", () => {
  assert.deepEqual(nameLetters("inferno", 1, "ab cd"), [red, orange, red, yellow, red]);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("a Premium or team name past tier I, and any solid or kit name, is drawn with one style", () => {
  assert.equal(nameLetters("inferno", 2, "siddyb"), null);
  assert.equal(nameLetters("LAL", 2, "siddyb"), null);
  for (const id of ["SKY", "kit-fog"]) assert.equal(nameLetters(id, 1, "siddyb"), null, id);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("no color, or one that isn't a name color, is drawn with one style", () => {
  for (const id of [undefined, "", "voltage", "toString"]) assert.equal(nameLetters(id, 1, "ab"), null, String(id));
});

test("an empty name has no letters to color", () => {
  assert.deepEqual(nameLetters("inferno", 1, ""), []);
});
