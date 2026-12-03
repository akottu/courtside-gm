/** optimalBlacktopAssignment: seats up to three players in Guard, Wing and Big for the least total penalty. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { blacktopPenalty, optimalBlacktopAssignment } from "@/domain/modes/blacktop";
import { madeUpPlayer } from "../../helpers/draft";

test("three players drafted big, guard, wing are seated guard, wing, big", () => {
  const big = madeUpPlayer(80, ["C"]);
  const guard = madeUpPlayer(80, ["PG"]);
  const wing = madeUpPlayer(80, ["SF"]);
  const players = [big, guard, wing];
  const seat = optimalBlacktopAssignment(players);
  assert.deepEqual(
    seat.map((i) => players[i]),
    [guard, wing, big],
  );
});

test("two players get the two slots that suit them best", () => {
  const big = madeUpPlayer(80, ["C"]);
  const guard = madeUpPlayer(80, ["PG"]);
  const players = [big, guard];
  const seat = optimalBlacktopAssignment(players);
  // Guard at Guard (0) and the big at Wing (2) beats the big at Guard (5) and the guard at Wing (2).
  assert.deepEqual(
    seat.map((i) => players[i]),
    [guard, big],
  );
});

test("a wing who can also play center takes the Wing, so the true center plays Big and nobody loses rating", () => {
  const center = madeUpPlayer(80, ["C"]);
  const guard = madeUpPlayer(80, ["PG"]);
  const swing = madeUpPlayer(80, ["SF", "C"]);
  const players = [center, guard, swing];
  const seat = optimalBlacktopAssignment(players);
  assert.deepEqual(
    seat.map((i) => players[i]),
    [guard, swing, center],
  );
  assert.equal(
    seat.reduce((t, p, slot) => t + blacktopPenalty(players[p].positions, slot), 0),
    0,
  );
});

test("one player is seated in the first slot", () => {
  assert.deepEqual(optimalBlacktopAssignment([madeUpPlayer(80, ["C"])]), [0]);
});

test("no players give no seating", () => {
  assert.deepEqual(optimalBlacktopAssignment([]), []);
});

test("more than three players seats only the first three", () => {
  const players = [
    madeUpPlayer(80, ["C"]),
    madeUpPlayer(80, ["PG"]),
    madeUpPlayer(80, ["SF"]),
    madeUpPlayer(99, ["PG"]),
  ];
  const seat = optimalBlacktopAssignment(players);
  assert.equal(seat.length, 3);
  assert.ok(!seat.includes(3));
});
