/**
 * pickLotPlayer (src/domain/modes/franchise.ts): someone for an empty
 * Franchise board spot, of any quality rated LOT_MIN_RATING or more; never a
 * player version ("2013 LeBron James") already listed this month, and never a
 * player with another version on the board right now (`onBoard`). Other
 * versions of a listed player: pickLotPlayerVersions.test.ts.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { franchisePlayers, LOT_MIN_RATING, pickLotPlayer, versionKey } from "@/domain/modes/franchise";

const eligible = franchisePlayers().filter((p) => p.rating >= LOT_MIN_RATING);
const none = () => new Set<number>();

// ── Happy ────────────────────────────────────────────────────────────

test("the draw picks among everyone eligible: the lowest draw the first, the highest the last", () => {
  assert.equal(pickLotPlayer(new Set(), none(), () => 0)?.id, eligible[0].id);
  assert.equal(pickLotPlayer(new Set(), none(), () => 0.999999)?.id, eligible[eligible.length - 1].id);
});

test("any quality can come up: stars and bench players alike", () => {
  const picks = Array.from({ length: 200 }, (_, i) => pickLotPlayer(new Set(), none(), () => i / 200)!.rating);
  assert.ok(Math.max(...picks) >= 95, `best ${Math.max(...picks)}`);
  assert.ok(Math.min(...picks) < 80, `worst ${Math.min(...picks)}`);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a version already listed this month is never picked again", () => {
  const listed = new Set([versionKey(eligible[0])]);
  const p = pickLotPlayer(listed, none(), () => 0);
  assert.ok(p);
  assert.equal(versionKey(p), versionKey(eligible[1]));
});

test("a player with a version on the board isn't picked again, in any season", () => {
  const multi = eligible.find((p) => eligible.filter((q) => q.id === p.id).length > 1)!;
  assert.ok(multi, "fixture: someone has several versions");
  const onBoard = new Set([multi.id]);
  for (let i = 0; i < 400; i++) {
    const p = pickLotPlayer(new Set(), onBoard, () => i / 400);
    assert.notEqual(p?.id, multi.id, `draw ${i}`);
  }
});

test("nobody under LOT_MIN_RATING", () => {
  assert.ok(
    franchisePlayers().some((p) => p.rating < LOT_MIN_RATING),
    "fixture: some real players are rated lower",
  );
  for (let i = 0; i < 300; i++) assert.ok(pickLotPlayer(new Set(), none(), () => i / 300)!.rating >= LOT_MIN_RATING);
});

// ── Invalid input ────────────────────────────────────────────────────

test("with everyone already listed, there's no one to pick", () => {
  assert.equal(
    pickLotPlayer(new Set(eligible.map(versionKey)), none(), () => 0.5),
    null,
  );
});
