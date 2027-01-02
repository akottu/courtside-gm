// How a mode's standings rank (src/domain/progression/modeBoards.ts modeStanding): Gauntlet by best streak and
// Playoff Run by titles, each its own paid board; every other mode by its rating, The Cut's rating being
// "gauntlet" (its New game id is "group-gauntlet").
import assert from "node:assert/strict";
import { test } from "node:test";
import { GAUNTLET_STREAK_BOARD, modeStanding, PLAYOFF_RUNS_BOARD } from "@/domain/progression/modeBoards";

// ── Happy ───────────────────────────────────────────────────────────

test("Gauntlet ranks by best streak and Playoff Run by titles, each its own board", () => {
  assert.deepEqual(modeStanding("gauntlet"), {
    ranksBy: "streak",
    ownBoard: GAUNTLET_STREAK_BOARD,
    ratingFormat: "gauntlet",
  });
  assert.deepEqual(modeStanding("playoff-run"), {
    ranksBy: "titles",
    ownBoard: PLAYOFF_RUNS_BOARD,
    ratingFormat: "playoff-run",
  });
});

test("a 1v1 mode or a group mode ranks by its own rating; The Cut's is gauntlet", () => {
  for (const id of ["standard", "mystery", "sealed-list", "tag-team"]) {
    assert.deepEqual(modeStanding(id), { ranksBy: "rating", ownBoard: null, ratingFormat: id });
  }
  assert.equal(modeStanding("group-gauntlet").ratingFormat, "gauntlet");
  assert.equal(modeStanding("group-gauntlet").ranksBy, "rating");
});

// ── Invalid ─────────────────────────────────────────────────────────

test("a name on every object's prototype is just an unknown mode, ranked by a rating of that name", () => {
  assert.deepEqual(modeStanding("constructor"), { ranksBy: "rating", ownBoard: null, ratingFormat: "constructor" });
});
