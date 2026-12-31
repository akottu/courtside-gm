/**
 * Action: an award is shortened for a card (src/domain/players/cardAccolades shortAccolade): Rookie of the Year
 * is ROTY, Sixth Man of the Year 6MOY, Most Improved MIP, and so on, keeping a count in front; on a card, both
 * the chips and the career line read short (cardAccolades).
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { cardAccolades, shortAccolade } from "@/domain/players/cardAccolades";

// ── Happy path ────────────────────────────────────────────────────────────────

test("long award names read the way fans say them", () => {
  assert.deepEqual(
    ["Rookie of the Year", "Sixth Man of the Year", "Most Improved", "Slam Dunk Champion", "3-Point Champion"].map(
      shortAccolade,
    ),
    ["ROTY", "6MOY", "MIP", "Dunk Champ", "3PT Champ"],
  );
  assert.equal(shortAccolade("All-NBA First Team"), "All-NBA 1st");
});

test("a count in front stays: 4x Sixth Man of the Year is 4x 6MOY", () => {
  assert.equal(shortAccolade("4x Sixth Man of the Year"), "4x 6MOY");
});

test("a season card shows the short names in its chips and its career line", () => {
  const card = cardAccolades({
    season: 1974,
    seasonAccolades: ["Scoring Champ", "Rookie of the Year"],
    accolades: ["Scoring Champ", "All-NBA", "Rookie of the Year", "2x Sixth Man of the Year"],
  });
  assert.deepEqual(card.chips, ["Scoring Champ", "ROTY"]);
  assert.equal(card.byThen, "By 1974: Scoring Champ · All-NBA · ROTY · 2x 6MOY");
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("an award with no short name, or a nickname that only contains one, is unchanged", () => {
  for (const a of [
    "All-Star",
    "Champion",
    "MVP",
    "ROY runner-up",
    "Sixth Man of the Year finalist",
    "Dunk Champion (in sneakers)",
  ])
    assert.equal(shortAccolade(a), a);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("an empty award stays empty", () => {
  assert.equal(shortAccolade(""), "");
});
