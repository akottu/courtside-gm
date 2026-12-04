/**
 * optimalGmAssignment (src/domain/modes/fullGm.ts): which player goes in
 * each Full GM slot (result[slot] = index in the list): the five best by
 * rating start, in the positions that cost them least, and the bench follows
 * by rating. Up to five players are seated by trying every way to give them
 * the five starting spots (open spots are -1).
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { optimalGmAssignment } from "@/domain/modes/fullGm";
import { madeUpPlayer } from "../../helpers/draft";

// ── Happy ────────────────────────────────────────────────────────────

test("five players listed out of order are seated in their natural slots", () => {
  const players = ["C", "SF", "PG", "PF", "SG"].map((pos) => madeUpPlayer(80, [pos]));
  assert.deepEqual(optimalGmAssignment(players), [2, 4, 1, 3, 0]);
});

test("with thirteen, the five best start in position and the bench runs by rating", () => {
  const starters = ["C", "SF", "PG", "PF", "SG"].map((pos) => madeUpPlayer(90, [pos])); // indexes 0-4
  const bench = [72, 78, 75, 71, 79, 70, 77, 73].map((r) => madeUpPlayer(r, ["SF"])); // indexes 5-12
  const slots = optimalGmAssignment([...starters, ...bench]);
  assert.deepEqual(slots.slice(0, 5), [2, 4, 1, 3, 0]);
  assert.deepEqual(
    slots.slice(5).map((i) => [...starters, ...bench][i].rating),
    [79, 78, 77, 75, 73, 72, 71, 70],
  );
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a better player out of position still starts over a worse one in position", () => {
  // Six players: five 80s (PG..C) and a 95 centre; the 95 starts and a natural 80 goes to the bench.
  const five = ["PG", "SG", "SF", "PF", "C"].map((pos) => madeUpPlayer(80, [pos]));
  const big = madeUpPlayer(95, ["C"]);
  const slots = optimalGmAssignment([...five, big]);
  assert.ok(slots.slice(0, 5).includes(5), `${slots}`);
  assert.equal(slots.length, 6);
});

test("fewer than five players take their own spots, not just the first ones (open spots are -1)", () => {
  const players = [madeUpPlayer(80, ["SG"]), madeUpPlayer(80, ["PG"])];
  assert.deepEqual(optimalGmAssignment(players), [1, 0, -1, -1, -1]);
  // Franchise: a PG and two centres seat at PG, PF and C, not PG, SG and SF.
  const three = [madeUpPlayer(91, ["PG", "SG"]), madeUpPlayer(99, ["C"]), madeUpPlayer(94, ["C"])];
  const slots = optimalGmAssignment(three);
  assert.equal(slots[0], 0);
  assert.deepEqual([slots[1], slots[2]], [-1, -1]);
  // Two centres, one spot: the better one (the 99) plays C, the other takes the PF penalty.
  assert.deepEqual([slots[3], slots[4]], [2, 1]);
});

// ── Invalid input ────────────────────────────────────────────────────

test("no players: no slots", () => {
  assert.deepEqual(optimalGmAssignment([]), []);
});
