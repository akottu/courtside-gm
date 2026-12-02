/**
 * franchisePlayer (src/domain/modes/franchise.ts): one player as the
 * Franchise board knows him (at his best rating), by id.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { franchisePlayer } from "@/domain/modes/franchise";
import { allPoolIds, getPool } from "@/domain/players/pools";
import { realPlayer } from "../../helpers/draft";

// ── Happy ────────────────────────────────────────────────────────────

test("a real player's id gives him at his best rating across pools", () => {
  const id = realPlayer("LeBron James").id;
  const ratings = allPoolIds().flatMap((pool) =>
    getPool(pool)
      .filter((q) => q.id === id)
      .map((q) => q.rating),
  );
  assert.ok(new Set(ratings).size > 1, "fixture: he has different ratings in different pools");
  const p = franchisePlayer(id);
  assert.equal(p?.name, "LeBron James");
  assert.equal(p?.rating, Math.max(...ratings));
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a movie character's id gives no one", () => {
  const monstars = getPool("fictional-legends").find((p) => p.id >= 90_000);
  assert.ok(monstars);
  assert.equal(franchisePlayer(monstars.id), null);
});

// ── Invalid input ────────────────────────────────────────────────────

test("an id nobody has gives no one", () => {
  assert.equal(franchisePlayer(0), null);
  assert.equal(franchisePlayer(-5), null);
  assert.equal(franchisePlayer(Number.NaN), null);
});
