// What a GM shares from a board card: their place, the board and its theme, the series from their side, the power.
import { test } from "node:test";
import assert from "node:assert/strict";
import { rankShareText, resultFromSide, siteLink } from "@/domain/progression/rankShare";

test("a win on today's Daily Draft shares the place, theme, result and power with a dare", () => {
  const text = rankShareText({
    board: "daily",
    label: "Retired Jerseys",
    past: false,
    rank: 4,
    seriesResult: "4-2",
    won: true,
    power: 92.64,
  });
  assert.equal(
    text,
    "Ranked 4th on today's Daily Draft (Retired Jerseys) · W 4-2 · Power 92.6 on Courtside GM. Can you beat it?",
  );
});

test("a closed board reads as finished, and a loss reads from the GM's side", () => {
  const text = rankShareText({
    board: "modeWeek",
    label: "Second Price",
    past: true,
    rank: 11,
    seriesResult: "4-3",
    won: false,
    power: 88,
  });
  assert.equal(
    text,
    "Finished 11th on last week's Mode of the Week (Second Price) · L 3-4 · Power 88.0 on Courtside GM. Can you beat it?",
  );
});

test("a board with no theme name leaves the brackets out", () => {
  const text = rankShareText({ board: "weekly", past: false, rank: 1, seriesResult: "4-0", won: true, power: 95.6 });
  assert.equal(
    text,
    "Ranked 1st on this week's Weekly Challenge · W 4-0 · Power 95.6 on Courtside GM. Can you beat it?",
  );
});

test("a result or power that didn't load is left out instead of shared as garbage", () => {
  const text = rankShareText({ board: "daily", past: false, rank: 2, seriesResult: "", won: true, power: NaN });
  assert.equal(text, "Ranked 2nd on today's Daily Draft on Courtside GM. Can you beat it?");
});

test("the result is turned to the GM's side and links are absolute", () => {
  assert.equal(resultFromSide("4-1", true), "W 4-1");
  assert.equal(resultFromSide("4-1", false), "L 1-4");
  assert.equal(siteLink("/draft?daily=2026-12-20"), "https://www.courtsidegm.com/draft?daily=2026-12-20");
  assert.equal(siteLink("second-price?week=x"), "https://www.courtsidegm.com/second-price?week=x");
});
