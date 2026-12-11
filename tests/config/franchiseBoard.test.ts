// Configuration: the Franchise board agrees with the player data. A full
// board of BOARD_PLAYERS, every version on it a different player, still leaves
// someone new under pickLotPlayer's rules for a whole month of refills, so the
// board always has BOARD_PLAYERS players (and its head coach).
import assert from "node:assert/strict";
import { test } from "node:test";
import { BOARD_PLAYERS, pickLotPlayer, versionKey } from "@/domain/modes/franchise";
import { random, withSeed } from "@/domain/rng";

/** More than a month can list: every spot refilled every day for 31 days. */
const MONTH_OF_LOTS = BOARD_PLAYERS * 31;

test("a month of refills never runs out, and the board never holds two versions of one player", () => {
  withSeed("franchise-board", () => {
    const rnd = () => random("lot");
    const listed = new Set<string>();
    const board: number[] = [];
    for (let i = 0; i < MONTH_OF_LOTS; i++) {
      if (board.length === BOARD_PLAYERS) board.splice(Math.floor(rnd() * BOARD_PLAYERS), 1); // a lot claimed or dropped
      const p = pickLotPlayer(listed, new Set(board), rnd);
      assert.ok(p, `lot ${i + 1} filled`);
      assert.ok(!board.includes(p.id), `${p.name}: a second version on the board`);
      listed.add(versionKey(p));
      board.push(p.id);
    }
  });
});
