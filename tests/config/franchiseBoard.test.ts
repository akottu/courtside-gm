// Configuration: the Franchise board's tiers agree with the player data.
// Every tier the board has spots for has more players than spots under
// pickLotPlayer's own rule, so a claimed or dropped lot can always be refilled.
import assert from "node:assert/strict";
import { test } from "node:test";
import { BOARD, pickLotPlayer, tierOf, type LotTier } from "@/domain/modes/franchise";
import { random, withSeed } from "@/domain/rng";

test("with every spot of a tier filled, there is still someone new for that tier", () => {
  const tiers = Array.from(new Set(BOARD)) as LotTier[];
  for (const tier of tiers) {
    const spots = BOARD.filter((t) => t === tier).length;
    withSeed(`board-${tier}`, () => {
      const rnd = () => random("lot");
      const onBoard = new Set<number>();
      for (let i = 0; i < spots; i++) {
        const p = pickLotPlayer(tier, onBoard, rnd);
        assert.ok(p, `${tier}: spot ${i + 1} filled`);
        onBoard.add(p.id);
      }

      const next = pickLotPlayer(tier, onBoard, rnd);

      assert.ok(next, `${tier}: a refill exists`);
      assert.ok(!onBoard.has(next.id) && tierOf(next.rating) === tier);
    });
  }
});
