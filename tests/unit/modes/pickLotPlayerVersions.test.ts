// Picking a Franchise board spot when versions are listed (pickLotPlayer with
// versionKey, src/domain/modes/franchise.ts): a version listed this month never
// comes back; another season of the same player can, but only once no
// version of him is on the board (2011 Dwight after 2010 Dwight is claimed).
// The rest of pickLotPlayer is in tests/unit/modes/pickLotPlayer.
// Invalid input: covered there.
import assert from "node:assert/strict";
import { test } from "node:test";
import { franchisePlayers, LOT_MIN_RATING, pickLotPlayer, versionKey } from "@/domain/modes/franchise";
import type { Player } from "@/domain/types";

const KOBE = 12;
const kobe = (season: number) => {
  const p = franchisePlayers().find((x) => x.id === KOBE && x.season === season);
  assert.ok(p, `fixture: Kobe has a ${season} version`);
  return p;
};
const kobes = () => franchisePlayers().filter((p) => p.id === KOBE && p.rating >= LOT_MIN_RATING);
/** Every eligible version listed, except those in `open`. */
const listedBut = (...open: Player[]) =>
  new Set(
    franchisePlayers()
      .filter((p) => p.rating >= LOT_MIN_RATING && !open.includes(p))
      .map(versionKey),
  );
const nobodyOnBoard = () => new Set<number>();

// ── Happy ────────────────────────────────────────────────────────────

test("with every version listed but 2009 Kobe, 2009 Kobe is the pick, whatever the draw", () => {
  const k09 = kobe(2009);
  for (const r of [0, 0.2, 0.5, 0.99])
    assert.equal(
      pickLotPlayer(listedBut(k09), nobodyOnBoard(), () => r),
      k09,
    );
});

test("once one Kobe season is off the board (claimed), another season can come up", () => {
  const k09 = kobe(2009);
  const others = kobes().filter((p) => p !== k09);
  assert.ok(others.length > 0, "fixture: Kobe has another eligible season");
  const listed = listedBut(...others);
  listed.add(versionKey(k09)); // listed this month, but claimed: not on the board
  const pick = pickLotPlayer(listed, nobodyOnBoard(), () => 0);
  assert.equal(pick?.id, KOBE);
  assert.notEqual(pick?.season, 2009);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("while a Kobe season is on the board, no other Kobe season comes up", () => {
  const k09 = kobe(2009);
  const others = kobes().filter((p) => p !== k09);
  const listed = listedBut(...others);
  listed.add(versionKey(k09));
  assert.equal(
    pickLotPlayer(listed, new Set([KOBE]), () => 0),
    null,
  );
});

test("once 2009 Kobe is listed too, there's nobody left to pick", () => {
  const listed = listedBut(kobe(2009));
  listed.add(versionKey(kobe(2009)));
  assert.equal(
    pickLotPlayer(listed, nobodyOnBoard(), () => 0.5),
    null,
  );
});
