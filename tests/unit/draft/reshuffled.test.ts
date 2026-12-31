// A new order for the same players before the draft begins (reshuffled, src/domain/draft/draft.ts): a Weekly
// Challenge try's own roll over the week's ten.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createDraft, reshuffled, resolveRound } from "@/domain/draft/draft";
import { drawPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";

const ids = (players: { id: number }[]) => players.map((p) => p.id);
const fresh = () => withSeed("week-ten", () => createDraft("all-decades", drawPool("all-decades")));

test("the same players come up, in a new order, and the pool lists them in that order", () => {
  const d = fresh();
  const before = [d.currentPlayer!, ...d.queue];

  const orders = ["roll-a", "roll-b", "roll-c"].map((seed) => withSeed(seed, () => reshuffled(d)));

  for (const o of orders) {
    const after = [o.currentPlayer!, ...o.queue];
    assert.deepEqual([...ids(after)].sort(), [...ids(before)].sort());
    assert.deepEqual(ids(o.pool), ids(after));
  }
  assert.ok(
    orders.some((o) => ids([o.currentPlayer!, ...o.queue]).join() !== ids(before).join()),
    "some roll changes the order",
  );
});

test("once a player has been bid on, the order is left alone", () => {
  const d = fresh();
  const started = withSeed("bid", () => resolveRound(d, { passed: false, amount: 3 }, { passed: false, amount: 1 }));

  assert.equal(
    withSeed("roll", () => reshuffled(started)),
    started,
  );
});

test("an empty draft is left alone", () => {
  const empty = { ...fresh(), currentPlayer: null, queue: [] };
  assert.equal(
    withSeed("roll", () => reshuffled(empty)),
    empty,
  );
});
