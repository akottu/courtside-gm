/**
 * isRealPlayer (src/domain/modes/franchise.ts): real NBA players only; ids
 * from 90000 up are movie characters and celebrities (the fun pools), kept
 * off the Franchise board.
 *
 * No invalid-input path: ids come from the content files or a lot row's
 * player_id column (an integer).
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { isRealPlayer } from "@/domain/modes/franchise";
import { getPool } from "@/domain/players/pools";
import { realPlayer } from "../../helpers/draft";

// ── Happy ────────────────────────────────────────────────────────────

test("a real NBA player is real, up to id 89999", () => {
  assert.equal(isRealPlayer(realPlayer("Stephen Curry")), true);
  assert.equal(isRealPlayer({ id: 89_999 }), true);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("movie characters and rappers from the fun pools are not real players, from id 90000", () => {
  assert.equal(isRealPlayer({ id: 90_000 }), false);
  const fun = [...getPool("fictional-legends"), ...getPool("rappers")].filter((p) => p.id >= 90_000);
  assert.ok(fun.length > 0, "fixture: the fun pools have made-up players");
  for (const p of fun) assert.equal(isRealPlayer(p), false, p.name);
});
