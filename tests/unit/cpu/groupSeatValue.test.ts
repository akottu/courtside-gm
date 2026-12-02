// How a seat's finished group-draft team fares against the field
// (groupSeatValue, src/domain/cpu/groupBrain.ts): the look-ahead levels'
// score for an imagined draft.
import assert from "node:assert/strict";
import { test } from "node:test";
import { groupSeatValue } from "@/domain/cpu/groupBrain";
import { ROSTER_SIZE } from "@/domain/types";
import { entry, playGroup } from "../../helpers/cpu";

test("each seat's value is a chance from 0 to 1, and a table's values average one half", () => {
  const { s } = playGroup("value-table", ["rookie", "superstar", "pro", "all-star", "starter", "rookie"]);
  const values = s.seats.map((_, i) => groupSeatValue(s, i));
  for (const v of values) assert.ok(v >= 0 && v <= 1, `value ${v}`);
  const avg = values.reduce((a, b) => a + b, 0) / values.length;
  assert.ok(Math.abs(avg - 0.5) < 1e-9, `average ${avg}`);
});

test("swapping two seats' different rosters swaps their values", () => {
  const { s } = playGroup("value-swap", ["rookie", "superstar", "pro", "all-star"]);
  const swapped = {
    ...s,
    seats: s.seats.map((seat, i) =>
      i === 0 ? { ...seat, roster: s.seats[1].roster } : i === 1 ? { ...seat, roster: s.seats[0].roster } : seat,
    ),
  };
  assert.ok(Math.abs(groupSeatValue(swapped, 0) - groupSeatValue(s, 1)) < 1e-12);
  assert.ok(Math.abs(groupSeatValue(swapped, 1) - groupSeatValue(s, 0)) < 1e-12);
  assert.notEqual(groupSeatValue(s, 0), groupSeatValue(s, 1), "the two teams differ");
});

test("with every seat holding the same roster, each seat's value is exactly one half", () => {
  const { s } = playGroup("value-even", ["starter", "starter", "starter"]);
  const same = { ...s, seats: s.seats.map((seat) => ({ ...seat, roster: s.seats[0].roster })) };
  for (let i = 0; i < same.seats.length; i++) assert.ok(Math.abs(groupSeatValue(same, i) - 0.5) < 1e-12, `seat ${i}`);
});

test("a seat holding the pool's five best players is worth more than half; the five worst, less than half", () => {
  const { s } = playGroup("value-extremes", ["starter", "starter", "starter", "starter"]);
  const byRating = [...s.pool].sort((a, b) => b.rating - a.rating);
  const holding = (players: typeof byRating) => ({
    ...s,
    seats: s.seats.map((seat, i) => (i === 0 ? { ...seat, roster: players.map((p) => entry(p, 5)) } : seat)),
  });
  const best = groupSeatValue(holding(byRating.slice(0, ROSTER_SIZE)), 0);
  const worst = groupSeatValue(holding(byRating.slice(-ROSTER_SIZE)), 0);
  assert.ok(best > 0.5, `best five: ${best}`);
  assert.ok(worst < 0.5, `worst five: ${worst}`);
});

test("a player won but not yet placed (pending) counts toward the seat's team as if placed", () => {
  // Pending entries exist while a GM still has to choose a slot for a player won.
  const { s } = playGroup("value-pending", ["starter", "starter", "starter"]);
  const seat0 = s.seats[0];
  const held = seat0.roster[0]!;
  const unplaced = {
    ...s,
    seats: s.seats.map((seat, i) =>
      i === 0 ? { ...seat, roster: [null, ...seat0.roster.slice(1)], pending: [held] } : seat,
    ),
  };
  const empty = {
    ...s,
    seats: s.seats.map((seat, i) => (i === 0 ? { ...seat, roster: [null, ...seat0.roster.slice(1)] } : seat)),
  };
  assert.ok(Math.abs(groupSeatValue(unplaced, 0) - groupSeatValue(s, 0)) < 1e-12, "pending counts like placed");
  assert.ok(groupSeatValue(unplaced, 0) > groupSeatValue(empty, 0), "pending is worth more than an empty slot");
});

// Invalid input: not applicable. The state comes from the group engine.
