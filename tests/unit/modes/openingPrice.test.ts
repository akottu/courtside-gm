/**
 * openingPrice: a Franchise lot's opening price, the player's fair price
 * times 0.8 to 1.25 (drawn from `rnd`), never under $1.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { openingPrice } from "@/domain/modes/franchise";
import { madeUpPlayer } from "../../helpers/draft";

const star = () => madeUpPlayer(95, ["SF"]); // worth $42

// ── Happy ────────────────────────────────────────────────────────────

test("the lowest draw opens at 80% of the player's worth", () => {
  assert.equal(
    openingPrice(star(), () => 0),
    Math.round(42 * 0.8),
  );
});

test("a middle draw opens a little over his worth", () => {
  assert.equal(
    openingPrice(star(), () => 0.5),
    Math.round(42 * 1.025),
  );
});

test("the highest draw opens just under 125% of his worth ($52.50 rounds to $52)", () => {
  assert.equal(
    openingPrice(star(), () => 0.999999),
    52,
  );
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a $1 player drawn low still opens at $1", () => {
  assert.equal(
    openingPrice(madeUpPlayer(50, ["SF"]), () => 0),
    1,
  );
});

// ── Invalid input ────────────────────────────────────────────────────

test("a draw outside 0-1 isn't clamped: the price follows it (callers pass a seeded draw in range)", () => {
  assert.equal(
    openingPrice(star(), () => 1),
    53,
  );
  assert.equal(
    openingPrice(star(), () => -10),
    1,
  );
});
