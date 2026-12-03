/**
 * adjustRoster (src/domain/modes/xfactor.ts): a roster with one X-Factor
 * game's rating changes applied: rounded, floored at 30, and a player who
 * sat out (Injury Prone) replaced by a 60-rated sub in his slot.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { adjustRoster } from "@/domain/modes/xfactor";
import { madeUpPlayer, rosterOf } from "../../helpers/draft";

const ratings = (r: ReturnType<typeof adjustRoster>) => r.map((e) => e?.player.rating ?? null);

// ── Happy ────────────────────────────────────────────────────────────

test("each slot's change is added to that player's rating, rounded", () => {
  const roster = rosterOf([80, 75, 70].map((r) => madeUpPlayer(r, ["SF"])));
  assert.deepEqual(ratings(adjustRoster(roster, [10, -3, 1.5], new Set())), [90, 72, 72]);
});

test("the roster passed in is left as it was", () => {
  const roster = rosterOf([madeUpPlayer(80, ["SF"])]);
  adjustRoster(roster, [10], new Set([0]));
  assert.equal(roster[0]?.player.rating, 80);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("no rating drops below 30, however big the nerf", () => {
  const roster = rosterOf([madeUpPlayer(40, ["SF"]), madeUpPlayer(90, ["SF"])]);
  assert.deepEqual(ratings(adjustRoster(roster, [-12, -100], new Set())), [30, 30]);
});

test("a player who sat out plays as a 60, whatever his rating or change", () => {
  const roster = rosterOf([madeUpPlayer(95, ["SF"]), madeUpPlayer(45, ["SF"]), madeUpPlayer(80, ["SF"])]);
  assert.deepEqual(ratings(adjustRoster(roster, [10, 0, 0], new Set([0, 1]))), [60, 60, 80]);
});

// ── Invalid input ────────────────────────────────────────────────────

test("empty slots stay empty, even with a change or a sit-out for that slot", () => {
  const roster = rosterOf([null, madeUpPlayer(80, ["SF"])]);
  assert.deepEqual(ratings(adjustRoster(roster, [10, 0], new Set([0]))), [null, 80]);
});
