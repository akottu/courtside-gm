// Picking a Franchise board spot when versions are listed (pickLotPlayer with
// versionKey, src/domain/modes/franchise.ts): a version listed this month never
// comes back, but another season of the same player still can. The rest of
// pickLotPlayer is in tests/unit/modes/pickLotPlayer.
// Invalid input: covered there.
import assert from "node:assert/strict";
import { test } from "node:test";
import { franchisePlayers, pickLotPlayer, tierOf, versionKey } from "@/domain/modes/franchise";
import type { Player } from "@/domain/types";

const KOBE = 12;
const kobe = (season: number) => {
  const p = franchisePlayers().find((x) => x.id === KOBE && x.season === season);
  assert.ok(p, `fixture: Kobe has a ${season} version`);
  return p;
};
/** Every version of `target`'s tier listed, except those in `open`. */
const listedBut = (...open: Player[]) =>
  new Set(
    franchisePlayers()
      .filter((p) => tierOf(p.rating) === tierOf(open[0].rating) && !open.includes(p))
      .map(versionKey),
  );

// ── Happy ────────────────────────────────────────────────────────────

test("with every version of the tier listed but 2009 Kobe, 2009 Kobe is the pick, whatever the draw", () => {
  const k09 = kobe(2009);
  const listed = listedBut(k09);
  for (const r of [0, 0.2, 0.5, 0.99])
    assert.equal(
      pickLotPlayer(tierOf(k09.rating), listed, () => r),
      k09,
    );
});

// ── Sad ──────────────────────────────────────────────────────────────

test("once 2009 Kobe is listed too, there's nobody left to pick", () => {
  const k09 = kobe(2009);
  const listed = listedBut(k09);
  listed.add(versionKey(k09));
  assert.equal(
    pickLotPlayer(tierOf(k09.rating), listed, () => 0.5),
    null,
  );
});

test("listing one Kobe season leaves his other seasons pickable", () => {
  const k09 = kobe(2009);
  const others = franchisePlayers().filter(
    (p) => p.id === KOBE && p !== k09 && tierOf(p.rating) === tierOf(k09.rating) && p.rating >= 72,
  );
  assert.ok(others.length > 0, "fixture: another Kobe season in the 2009 tier");
  const listed = listedBut(...others);
  listed.add(versionKey(k09));
  const pick = pickLotPlayer(tierOf(k09.rating), listed, () => 0);
  assert.equal(pick?.id, KOBE);
  assert.notEqual(pick?.season, 2009);
});
