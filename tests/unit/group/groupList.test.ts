// Checking one GM's sealed list in a group draft (validateGroupList, and
// allPassList for a GM who never sent one; src/domain/pvp/groupDraft.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { allPassList, validateGroupList } from "@/domain/pvp/groupDraft";
import { STARTING_BUDGET } from "@/domain/types";
import { groupListFor, newGroup } from "../../helpers/pvp";

test("a list covering the whole pool is accepted and returned in pool order", () => {
  const start = newGroup("glist-ok", "hall-of-fame", 3);
  const good = groupListFor(start, 0, (_r, i) => (i % 4 ? i % 6 : "pass"));

  const out = validateGroupList(start, [...good].reverse());

  assert.deepEqual(out, good);
});

test("a bid of the whole budget is accepted, and passes carry $0 whatever amount was sent", () => {
  const start = newGroup("glist-edges", "hall-of-fame", 3);
  const list = groupListFor(start, 0, () => STARTING_BUDGET).map((l, i) =>
    i === 0 ? { ...l, passed: true, amount: 99 } : l,
  );

  const out = validateGroupList(start, list);

  assert.deepEqual(out[0], { player_id: start.pool[0].id, passed: true, amount: 0 });
  assert.equal(out[1].amount, STARTING_BUDGET);
});

test("a GM who never sent a list is given one that passes on every pool player", () => {
  const start = newGroup("glist-allpass", "hall-of-fame", 3);

  const list = allPassList(start);

  assert.deepEqual(
    list.map((l) => l.player_id),
    start.pool.map((p) => p.id),
  );
  assert.ok(list.every((l) => l.passed && l.amount === 0));
});

test("a list missing a pool player is refused", () => {
  const start = newGroup("glist-short", "hall-of-fame", 3);

  assert.throws(() => validateGroupList(start, groupListFor(start, 0, () => 2).slice(1)), /every player/);
});

test("a list naming a player twice is refused", () => {
  const start = newGroup("glist-dup", "hall-of-fame", 3);
  const good = groupListFor(start, 0, () => 2);

  assert.throws(() => validateGroupList(start, [...good.slice(1), good[0], good[0]]), /twice/);
});

test("a list naming a player who isn't in the pool is refused", () => {
  const start = newGroup("glist-stranger", "hall-of-fame", 3);
  const bad = groupListFor(start, 0, () => 2).map((l, i) => (i ? l : { ...l, player_id: -1 }));

  assert.throws(() => validateGroupList(start, bad), /isn't in this pool/);
});

test("a bid over the starting budget, fractional, negative or not a number is refused", () => {
  const start = newGroup("glist-amounts", "hall-of-fame", 3);

  for (const amount of [STARTING_BUDGET + 1, 99, 2.5, -1, Number.NaN, "two", undefined]) {
    const bad = groupListFor(start, 0, () => 2).map((l, i) => (i ? l : { ...l, amount: amount as number }));
    assert.throws(() => validateGroupList(start, bad), /whole number/, `amount ${String(amount)}`);
  }
});

test(
  'a list line whose amount isn\'t a real number (null, "3") is refused',
  { todo: "violations.md: Sealed lists accept `null` and text amounts" },
  () => {
    const start = newGroup("glist-null-text", "hall-of-fame", 3);

    for (const amount of [null, "3"]) {
      const bad = groupListFor(start, 0, () => 2).map((l, i) =>
        i ? l : { ...l, amount: amount as unknown as number },
      );
      assert.throws(() => validateGroupList(start, bad), /whole number/, `amount ${JSON.stringify(amount)}`);
    }
  },
);

test("a list that isn't an array is refused", () => {
  const start = newGroup("glist-shape", "hall-of-fame", 3);

  for (const list of [null, "list", { length: 15 }]) assert.throws(() => validateGroupList(start, list), /Bad list/);
});
