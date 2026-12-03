// What a player card shows for when he played (eraLabel, src/domain/types.ts):
// his season for a season version ("2009"), his era for a player without one.
// Invalid input: n/a, the player comes from the pool data.
import assert from "node:assert/strict";
import { test } from "node:test";
import { eraLabel } from "@/domain/types";

// ── Happy ────────────────────────────────────────────────────────────

test("a season version shows his season, not his era", () => {
  assert.equal(eraLabel({ era: "2000s", season: 2009 }), "2009");
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a player without a season shows his era", () => {
  assert.equal(eraLabel({ era: "1990s-2000s" }), "1990s-2000s");
});
