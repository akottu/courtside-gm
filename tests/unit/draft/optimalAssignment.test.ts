/**
 * Action: seat a lineup (optimalAssignment, src/domain/draft/positionPenalty.ts):
 * given each player's positions, which slot (PG, SG, SF, PF, C) each one takes
 * so the team loses the least to playing out of position. Answers are cached by
 * the position lists.
 * No invalid path: callers pass a roster's own players (unknown positions are
 * treated as fitting anywhere by positionDistance, covered below).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { optimalAssignment, penaltyForSlot } from "@/domain/draft/positionPenalty";

const lineup = (...positions: string[][]) => positions.map((p) => ({ positions: p }));

test("five players listed in the wrong order each take their own position", () => {
  assert.deepEqual(optimalAssignment(lineup(["C"], ["PG"], ["SF"], ["SG"], ["PF"])), [4, 0, 2, 1, 3]);
});

test("two players who both want one slot: the one who can also play elsewhere moves", () => {
  // Both are centres, but the second also plays PF: he takes PF, nobody loses rating.
  const seats = optimalAssignment(lineup(["C"], ["PF", "C"], ["PG"], ["SG"], ["SF"]));
  assert.deepEqual(seats, [4, 3, 0, 1, 2]);
});

test("fewer than five players are seated among the first slots only", () => {
  // Two players use slots 0 and 1 (PG, SG): the guard takes PG, the centre SG.
  assert.deepEqual(optimalAssignment(lineup(["C"], ["PG"])), [1, 0]);
});

test("the chosen seating loses no more than any other seating", () => {
  const players = lineup(["PG"], ["PG"], ["C"], ["SF", "PF"], ["SG"]);
  const cost = (seats: number[]) => seats.reduce((t, slot, i) => t + penaltyForSlot(players[i].positions, slot), 0);
  const best = cost(optimalAssignment(players));
  const all = (rest: number[]): number[][] =>
    rest.length === 0 ? [[]] : rest.flatMap((x) => all(rest.filter((y) => y !== x)).map((p) => [x, ...p]));
  for (const seats of all([0, 1, 2, 3, 4])) assert.ok(best <= cost(seats), `${seats} costs ${cost(seats)} < ${best}`);
});

test("changing a returned seating doesn't change the answer the next time", () => {
  const players = lineup(["SG"], ["PG"], ["C"]);
  const first = optimalAssignment(players);
  first.reverse();
  first.push(99);
  assert.deepEqual(optimalAssignment(players), [1, 0, 2]);
});

test("the same positions in a different order get their own answer", () => {
  assert.deepEqual(optimalAssignment(lineup(["PG"], ["C"])), [0, 1]);
  assert.deepEqual(optimalAssignment(lineup(["C"], ["PG"])), [1, 0]);
});

test("a player listed with two positions isn't confused with two players", () => {
  // Run together, both lineups read "CPGSG"; they need different seatings.
  assert.deepEqual(optimalAssignment(lineup(["C", "PG"], ["SG"])), [0, 1]);
  assert.deepEqual(optimalAssignment(lineup(["C"], ["PG", "SG"])), [1, 0]);
});

test("a position the game doesn't know fits any slot, so the known player gets his own", () => {
  // "XX" costs nothing anywhere; the point guard takes PG.
  assert.deepEqual(optimalAssignment(lineup(["XX"], ["PG"])), [1, 0]);
  assert.equal(penaltyForSlot(["XX"], 4), 0);
});

test("no players seat no one; one player takes the first slot", () => {
  assert.deepEqual(optimalAssignment([]), []);
  assert.deepEqual(optimalAssignment(lineup(["C"])), [0]);
});
