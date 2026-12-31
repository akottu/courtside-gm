import { test } from "node:test";
import assert from "node:assert/strict";
import { pickOrder } from "@/domain/draft/pickOrder";
import type { HistoryEntry } from "@/domain/draft/draft";
import type { Player } from "@/domain/types";

const sale = (id: number, round: number, winner: HistoryEntry["winner"]) => ({
  player: { id } as Player,
  round,
  winner,
});

test("each sold player gets the round he went in", () => {
  const picks = pickOrder([sale(7, 1, "user"), sale(3, 2, "cpu"), sale(9, 3, "user")]);
  assert.deepEqual(Array.from(picks.entries()), [
    [7, 1],
    [3, 2],
    [9, 3],
  ]);
});

test("a player who came back up keeps the later sale, and an unsold round is skipped", () => {
  const picks = pickOrder([sale(7, 1, "user"), sale(4, 2, null), sale(7, 3, "cpu")]);
  assert.equal(picks.get(7), 3);
  assert.equal(picks.has(4), false);
});

test("an empty board gives no picks", () => {
  assert.equal(pickOrder([]).size, 0);
});
