/**
 * Action: dressing a head coach (suitColors, drawn by CoachBadge): a charcoal suit with his team's jersey color on
 * the tie and a pocket square in its trim, either giving way to the other when it wouldn't show on the charcoal.
 *
 * Sad path: a team whose colors are both too dark for the suit keeps the tie and pocket square alike. Invalid input:
 * a team with no colors gets the neutral jersey's.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { jerseyColors, suitColors } from "@/domain/players/jerseyColors";

// ── Happy path ────────────────────────────────────────────────────────────────

test("a coach wears his team's jersey color as his tie and its trim as the pocket square", () => {
  const bulls = jerseyColors(["Bulls"]);
  assert.deepEqual(suitColors("Bulls"), { tie: bulls.body, pocket: bulls.trim });
});

test("a black jersey that would vanish on the suit gives the tie to its trim (the Spurs' silver)", () => {
  const spurs = jerseyColors(["Spurs"]);
  assert.equal(suitColors("Spurs").tie, spurs.trim);
  assert.notEqual(suitColors("Spurs").tie, spurs.body);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("a dark navy jersey doesn't become an invisible pocket square: the pocket square matches the tie", () => {
  const pacers = jerseyColors(["Pacers"]);
  assert.deepEqual(suitColors("Pacers"), { tie: pacers.trim, pocket: pacers.trim });
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("an unknown team dresses in the neutral jersey's colors", () => {
  const neutral = jerseyColors(["Not A Team"]);
  const suit = suitColors("Not A Team");
  assert.ok([neutral.body, neutral.trim].includes(suit.tie));
  assert.ok([neutral.body, neutral.trim].includes(suit.pocket));
});
