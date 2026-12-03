// A Perfect Team's score (perfectScore and perfectRoster,
// src/domain/modes/perfectTeam.ts): the five seated in their best positions,
// then the same strength and chemistry a series uses.
// Sad path / invalid input: n/a, the picks are five players the page let you buy.
import assert from "node:assert/strict";
import { test } from "node:test";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { perfectRoster, perfectScore, type PricedPlayer } from "@/domain/modes/perfectTeam";
import { teamStrength } from "@/domain/simulation/simulation";
import { madeUpPlayer, realPlayer } from "../../helpers/draft";

const priced = (...names: string[]): PricedPlayer[] => names.map((n) => ({ player: realPlayer(n), price: 5 }));

// ── Happy ────────────────────────────────────────────────────────────

test("the score is the seated roster's strength plus its chemistry", () => {
  const picks = priced("Kobe Bryant", "Shaquille O'Neal", "Stephen Curry", "Kevin Garnett", "LeBron James");
  const roster = perfectRoster(picks);
  assert.equal(roster.filter(Boolean).length, 5);
  assert.ok(chemistryBoost(roster, "hall-of-fame") > 0, "fixture: Kobe and Shaq share the Lakers");
  assert.equal(perfectScore(picks, "hall-of-fame"), teamStrength(roster) + chemistryBoost(roster, "hall-of-fame"));
});

test("picks given in any order are seated in their natural spots: five 80s score 80", () => {
  const five = ["C", "PF", "SF", "SG", "PG"].map((pos) => ({ player: madeUpPlayer(80, [pos]), price: 5 }));
  assert.equal(perfectScore(five, "hall-of-fame"), 80);
});
