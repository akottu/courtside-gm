/**
 * Action: a player's team color for an edge on a dark card is picked (src/domain/players/teamColors
 * teamAccentOnDark): the primary when it reads on the card, else the secondary, else amber.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { teamAccentOnDark } from "@/domain/players/teamColors";

// ── Happy path ────────────────────────────────────────────────────────────────

test("a team whose primary reads on dark gets its primary (Celtics green)", () => {
  assert.equal(teamAccentOnDark(["Celtics"]), "#007A33");
});

test("a team with a dark primary gets its secondary (Heat yellow, Nets silver)", () => {
  assert.equal(teamAccentOnDark(["Heat"]), "#F9A01B");
  assert.equal(teamAccentOnDark(["Nets"]), "#C9CBCB");
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("a team with both colors too dark gets amber (the Jazz's navy and green)", () => {
  assert.equal(teamAccentOnDark(["Jazz"]), "#F59E0B");
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("no team, or one the data doesn't know, gets the default grey's lighter shade", () => {
  assert.equal(teamAccentOnDark(undefined), "#71717A");
  assert.equal(teamAccentOnDark(["Nowhere"]), "#71717A");
});
