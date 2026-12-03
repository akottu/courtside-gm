// Roster spots a group GM still has to fill (groupOpenSlots, src/domain/pvp/groupDraft.ts):
// open slots minus players they've won but not placed yet.
// Invalid input: n/a, it takes only the server's own GroupState and a seat the server picked.
import assert from "node:assert/strict";
import { test } from "node:test";
import { groupOpenSlots, startGroupRounds, type GroupState } from "@/domain/pvp/groupDraft";
import { withSeed } from "@/domain/rng";
import { newGroup } from "../../helpers/pvp";

const started = (seed: string) => withSeed(seed, () => startGroupRounds(newGroup(seed, "all-decades", 3)));
const entries = (g: GroupState, from: number, n: number) =>
  g.pool.slice(from, from + n).map((player) => ({ player, paid: 1, userBid: 1, cpuBid: 0 }));

test("a GM with an empty roster has all five spots to fill", () => {
  assert.equal(groupOpenSlots(started("open-empty"), 1), 5);
});

test("two players placed and one waiting to be placed leave two spots to fill", () => {
  const g = started("open-pending");
  const [a, b] = entries(g, 0, 2);
  const seat = { ...g.seats[0], roster: [a, b, null, null, null], pending: entries(g, 2, 1) };

  assert.equal(groupOpenSlots({ ...g, seats: [seat, ...g.seats.slice(1)] }, 0), 2);
});

test("a full roster has no spots to fill", () => {
  const g = started("open-full");
  const seat = { ...g.seats[2], roster: entries(g, 0, 5) };

  assert.equal(groupOpenSlots({ ...g, seats: [...g.seats.slice(0, 2), seat] }, 2), 0);
});
