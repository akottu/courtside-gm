/**
 * spreadOf: the biggest gap a set of players allows, split into two teams of
 * `size` (the best team you could build against everyone left over). Exact
 * over every split up to 12 players; above that, the top half by rating
 * against the rest.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { LUCK, spreadOf } from "@/domain/simulation/luck";
import type { Player } from "@/domain/types";
import { madeUpPlayer } from "../../helpers/draft";

const average = (team: Player[]) => team.reduce((s, p) => s + p.rating, 0) / team.length;
/** A strength that only counts centres, so the best split isn't the top players by rating. */
const centres = (team: Player[]) => team.filter((p) => p.positions.includes("C")).length;

// ── Happy ────────────────────────────────────────────────────────────

test("four players split two against two: the best pair against the other pair", () => {
  const players = [70, 90, 60, 80].map((r) => madeUpPlayer(r, ["SF"]));
  assert.equal(spreadOf(players, 2, average), 85 - 65);
});

test("up to twelve players every split is tried, even ones that don't follow the ratings", () => {
  // Six top-rated guards and six lower-rated centres: by this strength, the
  // best team is the six centres, which the top-half-by-rating shortcut misses.
  const players = [
    ...Array.from({ length: 6 }, () => madeUpPlayer(95, ["PG"])),
    ...Array.from({ length: 6 }, () => madeUpPlayer(70, ["C"])),
  ];
  assert.equal(spreadOf(players, 6, centres), 6);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("above twelve players it takes the top half by rating against the rest", () => {
  const players = [
    ...Array.from({ length: 7 }, () => madeUpPlayer(95, ["PG"])),
    ...Array.from({ length: 6 }, () => madeUpPlayer(70, ["C"])),
  ];
  // Top six by rating are all guards (0 centres) against one guard and six centres.
  assert.equal(spreadOf(players, 6, centres), -6);
});

test("fewer players than two full teams: the best team gets half of them, rounded down", () => {
  const players = [90, 80, 60].map((r) => madeUpPlayer(r, ["SF"]));
  // size 5 but only 3 players: one against two.
  assert.equal(spreadOf(players, 5, average), 90 - 70);
});

test("one player, or none, counts as the minimum spread", () => {
  assert.equal(spreadOf([madeUpPlayer(90, ["PG"])], 5, average), LUCK.minSpread);
  assert.equal(spreadOf([], 5, average), LUCK.minSpread);
});

// ── Invalid input ────────────────────────────────────────────────────

test("a team size of zero or less counts as the minimum spread", () => {
  const players = [90, 80, 70, 60].map((r) => madeUpPlayer(r, ["SF"]));
  assert.equal(spreadOf(players, 0, average), LUCK.minSpread);
  assert.equal(spreadOf(players, -2, average), LUCK.minSpread);
});
