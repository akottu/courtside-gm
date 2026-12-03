// A recap's roster rules from the roster's size (rulesForRoster,
// src/domain/recap/recapShared.ts; recapPlayers labels slots with them):
// 3 players is Blacktop, 13 is Full GM, anything else Standard.
// Sad path: n/a, no refusal case.
import assert from "node:assert/strict";
import { test } from "node:test";
import { rulesForRoster } from "@/domain/recap/recapShared";

test("a three-man roster uses Blacktop's rules, thirteen Full GM's, five Standard's", () => {
  assert.deepEqual(
    [3, 13, 5].map((n) => rulesForRoster({ length: n }).id),
    ["blacktop", "full-gm", "standard"],
  );
});

test("a roster of any other size (none, four, twelve) falls back to Standard's rules", () => {
  assert.deepEqual(
    [0, 4, 12].map((n) => rulesForRoster({ length: n }).id),
    ["standard", "standard", "standard"],
  );
});
