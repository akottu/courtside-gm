/** Full GM facilities: money left after the draft adds a flat bonus to the team's strength in the series. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { facilityFor } from "@/domain/modes/fullGm";
import { modeStrength } from "@/domain/modes/modes";
import { DEFAULT_POOL } from "@/domain/types";
import { gmTeam } from "../../helpers/draft";

const team = gmTeam(85);
const withMoneyLeft = (dollars: number) => modeStrength("full-gm", team, DEFAULT_POOL, dollars);
const base = withMoneyLeft(0);

test("$5 left builds a Practice Gym: +1 team strength", () => {
  assert.equal(facilityFor(5).name, "Practice Gym");
  assert.ok(Math.abs(withMoneyLeft(5) - base - 1) < 1e-9);
});

test("$40 or more left builds the Elite Campus: +5, the most there is", () => {
  assert.equal(facilityFor(40).name, "Elite Campus");
  assert.ok(Math.abs(withMoneyLeft(40) - base - 5) < 1e-9);
  assert.ok(Math.abs(withMoneyLeft(100) - base - 5) < 1e-9);
});

test("a dollar short of a tier gets the tier below: $19 is Training Staff (+2), not Performance Lab", () => {
  assert.equal(facilityFor(19).name, "Training Staff");
  assert.ok(Math.abs(withMoneyLeft(19) - base - 2) < 1e-9);
});

test("under $5 left builds nothing", () => {
  assert.equal(facilityFor(4).bonus, 0);
  assert.equal(withMoneyLeft(4), base);
});

test("a negative or non-number amount builds nothing", () => {
  assert.equal(facilityFor(-10).bonus, 0);
  assert.equal(facilityFor(Number.NaN).bonus, 0);
});

test("facilities count only in Full GM: money left changes no other mode's strength", () => {
  assert.equal(
    modeStrength("standard", team.slice(0, 5), DEFAULT_POOL, 40),
    modeStrength("standard", team.slice(0, 5), DEFAULT_POOL, 0),
  );
});
