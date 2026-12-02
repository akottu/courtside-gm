// The pool in the order a sealed list resolves (sealedPoolOf, src/domain/pvp/pvp.ts,
// and its alias sealedPool in pvpEngine.ts): the player up first, then the queue.
// Lists are written and checked against this order.
// Sad path: n/a, no refusal case. Invalid input: n/a, takes only the stored draft state.
import assert from "node:assert/strict";
import { test } from "node:test";
import { sealedPoolOf } from "@/domain/pvp/pvp";
import { sealedPool } from "@/domain/pvp/pvpEngine";
import { sealedMatch } from "../../helpers/pvp";

test("the player up now comes first, then the rest of the queue in order", () => {
  const s = sealedMatch("sealed-pool").state!;

  const ids = sealedPoolOf(s).map((p) => p.id);

  assert.deepEqual(ids, [s.currentPlayer!.id, ...s.queue.map((p) => p.id)]);
  assert.equal(ids.length, 10);
});

test("with nobody up yet (a Nomination draft), it's just the queue", () => {
  const s = sealedMatch("sealed-pool-none").state!;
  const none = { ...s, currentPlayer: null, queue: [s.currentPlayer!, ...s.queue] };

  assert.deepEqual(
    sealedPoolOf(none).map((p) => p.id),
    none.queue.map((p) => p.id),
  );
});

test("pvpEngine's sealedPool gives the same order", () => {
  const s = sealedMatch("sealed-pool-alias").state!;

  assert.deepEqual(sealedPool(s), sealedPoolOf(s));
});
