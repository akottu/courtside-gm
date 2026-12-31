// A Mystery sale keeps who had bought hints on him (resolveRound, src/domain/draft/draft.ts), for his card's eye.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createModeDraft, resolveRound, type DraftState } from "@/domain/draft/draft";
import { drawPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";

const fresh = (): DraftState =>
  withSeed("mystery-kept", () =>
    createModeDraft({ category: "all-decades", pool: drawPool("all-decades"), difficulty: "starter" }),
  );

test("the sides that bought a hint on the player up are kept with his sale", () => {
  const s = fresh();
  const up = s.currentPlayer!.id;
  const hinted: DraftState = {
    ...s,
    mode: "mystery",
    mysteryHints: { user: { playerId: up, hints: ["era"], spent: 1 }, cpu: { playerId: null, hints: [], spent: 0 } },
  };

  const sold = withSeed("mk-bids", () =>
    resolveRound(hinted, { passed: false, amount: 5 }, { passed: false, amount: 1 }),
  );

  assert.deepEqual(sold.history.at(-1)!.hinted, ["user"]);
});

test("hints bought on an earlier player don't count for this one, and a sale with none keeps nothing", () => {
  const s = fresh();
  const stale: DraftState = {
    ...s,
    mysteryHints: { user: { playerId: -1, hints: ["era"], spent: 1 }, cpu: { playerId: null, hints: [], spent: 0 } },
  };

  const sold = withSeed("mk-bids2", () =>
    resolveRound(stale, { passed: false, amount: 5 }, { passed: false, amount: 1 }),
  );

  assert.equal(sold.history.at(-1)!.hinted, undefined);
});
