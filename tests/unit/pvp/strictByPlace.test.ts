/**
 * Action: group rating changes made to follow the places strictly
 * (strictByPlace, src/domain/pvp/groupRatings): a better place always moves
 * by more, no two places move by the same amount, GMs sharing a place share a change.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { placementRatingChanges, strictByPlace } from "@/domain/pvp/groupRatings";

const falling = (xs: number[]) => xs.every((x, i) => i === 0 || x < xs[i - 1]);

// ── Happy ────────────────────────────────────────────────────────────

test("changes already in place order are kept", () => {
  assert.deepEqual(strictByPlace([30, 12, -4, -38], [1, 2, 3, 4]), [30, 12, -4, -38]);
});

test("a lower place that gained more is averaged with the one above it, then pulled a point apart", () => {
  assert.deepEqual(strictByPlace([20, 25, 3], [1, 2, 3]), [23, 22, 3]);
});

test("a field of CPU levels and a person: every place moves by its own amount, best first", () => {
  const ratings = [1000, 300, 600, 900, 1200, 1500, 1800, 2100];
  const places = [4, 8, 7, 6, 5, 3, 2, 1];
  const out = strictByPlace(placementRatingChanges(ratings.map((rating, i) => ({ rating, place: places[i] }))), places);
  const byPlace = [1, 2, 3, 4, 5, 6, 7, 8].map((p) => out[places.indexOf(p)]);
  assert.ok(falling(byPlace), byPlace.join(" "));
});

// ── Sad ──────────────────────────────────────────────────────────────

test("GMs who share a place share a change", () => {
  const out = strictByPlace([8, 3, 1, -14], [1, 2, 2, 4]);
  assert.equal(out[1], out[2]);
  assert.ok(out[0] > out[1] && out[1] > out[3]);
});

test("equal changes for every place become a falling run around them", () => {
  assert.ok(falling(strictByPlace([10, 10, 10, 10], [1, 2, 3, 4])));
});

// ── Invalid ──────────────────────────────────────────────────────────

test("no GMs: no changes", () => {
  assert.deepEqual(strictByPlace([], []), []);
});
