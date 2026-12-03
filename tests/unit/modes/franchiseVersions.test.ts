// Franchise's list of player versions (franchisePlayers and versionKey,
// src/domain/modes/franchise.ts): every real season version once, "2001 Kobe"
// and "2009 Kobe" being two. The rest of franchisePlayers is in
// tests/unit/modes/franchisePlayers.
// Sad path / invalid input: n/a, it reads the shipped pool data and takes no input.
import assert from "node:assert/strict";
import { test } from "node:test";
import { franchisePlayers, versionKey } from "@/domain/modes/franchise";

const KOBE = 12;

// ── Happy ────────────────────────────────────────────────────────────

test("every version is listed once", () => {
  const keys = franchisePlayers().map(versionKey);
  assert.deepEqual(
    keys.filter((k, i) => keys.indexOf(k) !== i),
    [],
  );
});

test("Kobe is listed once per season, each version with its own season", () => {
  const kobes = franchisePlayers().filter((p) => p.id === KOBE);
  assert.ok(kobes.length >= 2, `${kobes.length} Kobes`);
  assert.ok(kobes.every((p) => p.season));
  assert.equal(new Set(kobes.map((p) => p.season)).size, kobes.length);
});

test("a version's key is the player and season; a player without a season is just his id", () => {
  assert.equal(versionKey({ id: KOBE, season: 2009 }), "12@2009");
  assert.equal(versionKey({ id: KOBE }), "12");
  assert.notEqual(versionKey({ id: KOBE, season: 2001 }), versionKey({ id: KOBE, season: 2009 }));
});
