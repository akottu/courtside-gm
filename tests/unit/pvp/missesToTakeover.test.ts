// Missed clocks in a row before the CPU takes a seat (missesToTakeover,
// src/domain/pvp/pvp.ts; matchServer and groupOps): three shot clocks live,
// two daily clocks async. Sad path: n/a, no refusal case. Invalid input: n/a, takes a typed MatchFormat.
import assert from "node:assert/strict";
import { test } from "node:test";
import { missesToTakeover } from "@/domain/pvp/pvp";

test("live games allow three missed shot clocks; async round-by-round and sealed games two days", () => {
  assert.deepEqual((["live", "rounds", "sealed"] as const).map(missesToTakeover), [3, 2, 2]);
});
