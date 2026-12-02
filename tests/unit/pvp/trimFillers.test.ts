/** trimFillers: keeps every person on a board and only enough of the best-ranked fillers to fill the paid slots. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { BOT_IDS } from "@/domain/pvp/bots";
import { trimFillers } from "@/domain/pvp/fillers";

const [b1, b2, b3] = BOT_IDS;
const rows = [b1, "human-1", b2, "human-2", b3].map((id) => ({ id }));
const kept = (slots: number) => trimFillers(rows, (r) => r.id, slots).map((r) => r.id);

test("with room for everyone, every row stays in order", () => {
  assert.deepEqual(kept(5), [b1, "human-1", b2, "human-2", b3]);
});

test("with three slots and two people, only the best-ranked filler stays, order kept", () => {
  assert.deepEqual(kept(3), [b1, "human-1", "human-2"]);
});

test("when people fill the slots, no filler stays", () => {
  assert.deepEqual(kept(2), ["human-1", "human-2"]);
});

test("a person is never pushed out, even with fewer slots than people", () => {
  assert.deepEqual(kept(1), ["human-1", "human-2"]);
  assert.deepEqual(kept(0), ["human-1", "human-2"]);
});

test("a negative slot count keeps the people and no fillers", () => {
  assert.deepEqual(kept(-3), ["human-1", "human-2"]);
});

test("an empty board stays empty", () => {
  assert.deepEqual(
    trimFillers([], (r: { id: string }) => r.id, 5),
    [],
  );
});
