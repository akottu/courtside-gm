// Finding a board or roster line's player by season (franchisePlayer with a
// season, src/domain/modes/franchise.ts): that season's version; a line from
// before seasons, or a season no pool has, finds the player rather than nothing.
// Lookups by id alone are in tests/unit/modes/franchisePlayer.
import assert from "node:assert/strict";
import { test } from "node:test";
import { franchisePlayer, franchisePlayers } from "@/domain/modes/franchise";

const KOBE = 12;
const seasons = franchisePlayers()
  .filter((p) => p.id === KOBE)
  .map((p) => p.season!);

// ── Happy ────────────────────────────────────────────────────────────

test("each Kobe season finds that version, with that season's number", () => {
  assert.ok(seasons.includes(2001) && seasons.includes(2009), `fixture: seasons ${seasons}`);
  const k01 = franchisePlayer(KOBE, 2001)!;
  assert.equal(k01.season, 2001);
  assert.equal(k01.number, 8);
  assert.equal(franchisePlayer(KOBE, 2009)!.season, 2009);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a line saved before seasons (no season) still finds the player", () => {
  assert.equal(franchisePlayer(KOBE)?.id, KOBE);
  assert.equal(franchisePlayer(KOBE, null)?.id, KOBE);
});

test("a season no pool has falls back to the player, never to nothing", () => {
  assert.ok(!seasons.includes(1950));
  assert.equal(franchisePlayer(KOBE, 1950)?.id, KOBE);
});

// ── Invalid input ────────────────────────────────────────────────────

test("a season for an id nobody has finds nobody", () => {
  assert.equal(franchisePlayer(123456, 2009), null);
});
