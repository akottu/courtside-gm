/** chemistryBoost: the team-strength points a roster's chemistry adds (bonuses spread over every slot). */
import assert from "node:assert/strict";
import { test } from "node:test";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { NO_CHEM, namedRoster } from "../../helpers/draft";

const close = (actual: number, expected: number, msg?: string) =>
  assert.ok(Math.abs(actual - expected) < 1e-9, `${msg ?? ""} expected ${expected}, got ${actual}`);

// ── Happy ────────────────────────────────────────────────────────────

test("a five-man team gains 0.8, 1.8, 3.2 and 5.0 for 2, 3, 4 and 5 teammates", () => {
  const lakers = ["Magic Johnson", "Kobe Bryant", "Elgin Baylor", "Anthony Davis", "Kareem Abdul-Jabbar"];
  const expected = [0.8, 1.8, 3.2, 5.0];
  for (let n = 2; n <= 5; n++) {
    const names = lakers.map((l, i) => (i < n ? l : NO_CHEM[i]));
    close(chemistryBoost(namedRoster(...names)), expected[n - 2], `${n} Lakers`);
  }
});

test("two separate pairs add 8/5", () => {
  const roster = namedRoster("Magic Johnson", "Kobe Bryant", "Scottie Pippen", "Dennis Rodman", "Hakeem Olajuwon");
  close(chemistryBoost(roster), 8 / 5);
});

test("International countrymen add to the boost there and only there", () => {
  const roster = namedRoster("Tony Parker", "Steve Nash", "Giannis Antetokounmpo", "Dirk Nowitzki", "Rudy Gobert");
  close(chemistryBoost(roster, "international"), 4 / 5);
  close(chemistryBoost(roster, "hall-of-fame"), 0);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("five players from five franchises add nothing", () => {
  assert.equal(chemistryBoost(namedRoster(...NO_CHEM)), 0);
});

test("a full Lakers five adds nothing in the Lakers Legends pool", () => {
  const roster = namedRoster("Magic Johnson", "Kobe Bryant", "Elgin Baylor", "Anthony Davis", "Kareem Abdul-Jabbar");
  assert.equal(chemistryBoost(roster, "lakers-legends"), 0);
});

// ── Invalid input ────────────────────────────────────────────────────

test("empty slots count as zero in the average: a pair on a half-empty roster still adds 4/5", () => {
  close(chemistryBoost(namedRoster("Magic Johnson", null, null, null, "Kareem Abdul-Jabbar")), 4 / 5);
});

test("an all-empty roster adds nothing", () => {
  assert.equal(chemistryBoost([null, null, null, null, null]), 0);
});
