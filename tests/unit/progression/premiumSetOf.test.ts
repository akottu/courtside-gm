// Which Premium set an item is a piece of (premiumSetOf, src/domain/progression/premiumCosmetics.ts), and a set's
// pieces (setPieces): its court.
import assert from "node:assert/strict";
import { test } from "node:test";
import { PREMIUM_SETS, premiumSetOf, setPieces } from "@/domain/progression/premiumCosmetics";

// ── Happy ────────────────────────────────────────────────────────────

test("each set's one piece (its court) finds that set, and no piece is in two sets", () => {
  for (const set of PREMIUM_SETS) {
    assert.equal(setPieces(set).length, 1, set.key);
    for (const [slot, key] of setPieces(set)) assert.equal(premiumSetOf(slot, key)?.key, set.key, `${slot}:${key}`);
  }
});

test("Meadow's piece is its set court", () => {
  const meadow = PREMIUM_SETS.find((s) => s.key === "meadow")!;
  assert.deepEqual(setPieces(meadow), [["court", "set-meadow"]]);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a story court, a jersey, a Premium name color, ring or banner, a set's old banner, or a piece's key in another slot is no set's", () => {
  for (const [slot, key] of [
    ["header", "set-meadow"],
    ["header", "inferno"],
    ["color", "inferno"],
    ["ring", "inferno"],
    ["ring", "citrus"],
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
