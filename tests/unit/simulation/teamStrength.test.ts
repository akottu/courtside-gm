/**
 * teamStrength: a Standard five's strength, the average over its five slots
 * of each player's rating after his slot's position penalty. Empty slots
 * count as 0 (unlike Blacktop and Full GM, which skip them).
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { teamStrength } from "@/domain/simulation/simulation";
import { madeUpPlayer, rosterOf } from "../../helpers/draft";
import { naturalFive } from "../../helpers/coreSim";

// ── Happy ────────────────────────────────────────────────────────────

test("five players in their natural slots: the average of their ratings", () => {
  assert.equal(teamStrength(naturalFive(90, 85, 80, 75, 70)), 80);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a player out of position pays his slot's penalty: a centre at point guard counts 12 less", () => {
  const centreAtPoint = rosterOf([
    madeUpPlayer(80, ["C"]),
    madeUpPlayer(80, ["SG"]),
    madeUpPlayer(80, ["SF"]),
    madeUpPlayer(80, ["PF"]),
    madeUpPlayer(80, ["C"]),
  ]);
  assert.equal(teamStrength(centreAtPoint), (80 * 5 - 12) / 5);
});

test("empty slots count as 0 in the average", () => {
  const three = naturalFive(80).map((e, i) => (i < 3 ? e : null));
  assert.equal(teamStrength(three), (80 * 3) / 5);
});

test("a penalty can't push a player below 0", () => {
  const roster = rosterOf([madeUpPlayer(5, ["C"]), null, null, null, null]);
  assert.equal(teamStrength(roster), 0);
});

// ── Invalid input ────────────────────────────────────────────────────

test("an all-empty roster is 0", () => {
  assert.equal(teamStrength([null, null, null, null, null]), 0);
});
