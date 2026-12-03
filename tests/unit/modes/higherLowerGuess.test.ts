// Whether a Higher or Lower guess is right (isRight,
// src/domain/modes/higherLower.ts): "higher" is right when the next player is
// rated above the one shown, "lower" when below.
// Invalid input: n/a, a guess is typed "higher" | "lower" and the route refuses
// anything else (src/app/api/higher-lower/route.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { isRight } from "@/domain/modes/higherLower";
import { madeUpPlayer } from "../../helpers/draft";

const at = (rating: number) => madeUpPlayer(rating, ["SF"]);

// ── Happy ────────────────────────────────────────────────────────────

test("'higher' is right when the next player is rated higher", () => {
  assert.equal(isRight(at(80), at(81), "higher"), true);
});

test("'lower' is right when the next player is rated lower", () => {
  assert.equal(isRight(at(80), at(79), "lower"), true);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("'higher' is wrong when the next player is rated lower, and 'lower' when he's higher", () => {
  assert.equal(isRight(at(80), at(79), "higher"), false);
  assert.equal(isRight(at(80), at(81), "lower"), false);
});

test("against the same rating, neither guess is right", () => {
  assert.equal(isRight(at(80), at(80), "higher"), false);
  assert.equal(isRight(at(80), at(80), "lower"), false);
});
