// Slotting a player won in a round-by-round group draft (groupToPlace,
// groupPlacementOptions and placeGroupPick, src/domain/pvp/groupDraft.ts).
// Wins are slotted automatically today, so the tests that place by hand build
// a seat with a player waiting.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  groupPlacementOptions,
  groupToPlace,
  placeGroupPick,
  resolveGroupRound,
  startGroupRounds,
  type GroupState,
} from "@/domain/pvp/groupDraft";
import { withSeed } from "@/domain/rng";
import { newGroup } from "../../helpers/pvp";

/** A round-by-round group where seat 0 has the first pool player waiting to be slotted. */
function withPending(seed: string): GroupState {
  const s = withSeed(seed, () => startGroupRounds(newGroup(seed, "modern-day", 3)));
  const player = s.pool[0];
  const seats = [...s.seats];
  seats[0] = { ...seats[0], pending: [{ player, paid: 3, userBid: 3, cpuBid: 0 }] };
  return { ...s, seats };
}

test("a won player goes straight into a slot: nobody is ever left waiting to place", () => {
  let s = withSeed("place-auto", () => startGroupRounds(newGroup("place-auto", "modern-day", 3)));

  for (let i = 0; i < 4; i++) {
    s = withSeed("place-auto", () =>
      resolveGroupRound(s, {
        0: { passed: false, amount: 1 },
        1: { passed: true, amount: 0 },
        2: { passed: true, amount: 0 },
      }),
    );
    assert.equal(groupToPlace(s, 0), null, `after win ${i + 1}`);
  }
  assert.equal(s.seats[0].roster.filter(Boolean).length, 4);
});

test("a GM with a player waiting puts him in an offered slot", () => {
  const s = withPending("place-ok");
  const options = groupPlacementOptions(s, 0);
  assert.ok(options.length > 0);

  const next = placeGroupPick(s, 0, options[0]);

  assert.equal(next.seats[0].roster[options[0]]?.player.id, s.pool[0].id);
  assert.equal(groupToPlace(next, 0), null);
});

test("a GM with nobody waiting can't place", () => {
  const s = withPending("place-none");

  assert.deepEqual(groupPlacementOptions(s, 1), []);
  assert.throws(() => placeGroupPick(s, 1, 0), /no one to place/);
});

test("a slot that isn't offered is refused", () => {
  const s = withPending("place-bad");
  const offered = groupPlacementOptions(s, 0);
  const notOffered = [0, 1, 2, 3, 4, 7, -1].filter((i) => !offered.includes(i));

  for (const slot of notOffered) assert.throws(() => placeGroupPick(s, 0, slot), /isn't an option/, `slot ${slot}`);
});

test("a seat that doesn't exist (negative or past the last GM) has nobody to place and no slot options", () => {
  const s = withPending("place-no-seat");

  for (const seat of [-1, -3, 3, 99]) {
    assert.equal(groupToPlace(s, seat), null, String(seat));
    assert.deepEqual(groupPlacementOptions(s, seat), [], String(seat));
  }
});
