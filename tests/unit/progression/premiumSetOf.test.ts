// Which Premium set an item is a piece of (premiumSetOf, src/domain/progression/premiumCosmetics.ts), and a set's
// pieces (setPieces): its name color, ring, banner and court.
import assert from "node:assert/strict";
import { test } from "node:test";
import { PREMIUM_SETS, premiumSetOf, setPieces } from "@/domain/progression/premiumCosmetics";

// ── Happy ────────────────────────────────────────────────────────────

test("each of a set's three pieces finds that set, and no piece is in two sets", () => {
  for (const set of PREMIUM_SETS) {
    assert.equal(setPieces(set).length, 3, set.key);
    for (const [slot, key] of setPieces(set)) assert.equal(premiumSetOf(slot, key)?.key, set.key, `${slot}:${key}`);
  }
});

test("Meadow's pieces are its ring (kept as citrus) and its set banner and court", () => {
  const meadow = PREMIUM_SETS.find((s) => s.key === "meadow")!;
  assert.deepEqual(setPieces(meadow), [
    ["ring", "citrus"],
    ["header", "set-meadow"],
    ["court", "set-meadow"],
  ]);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a story court, a scene banner, a jersey, a Premium name color or a piece's key in another slot is no set's", () => {
  for (const [slot, key] of [
    ["color", "inferno"],
    ["color", "meadow"],
    ["court", "gold"],
    ["header", "sunset"],
    ["jersey", "1"],
    ["color", "set-gold"],
    ["ring", "meadow"],
  ] as const)
    assert.equal(premiumSetOf(slot, key), null, `${slot}:${key}`);
});

// ── Invalid input ────────────────────────────────────────────────────

test("an empty or unknown key is no set's", () => {
  assert.equal(premiumSetOf("ring", ""), null);
  assert.equal(premiumSetOf("court", "set-nope"), null);
});
