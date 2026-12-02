// The color tier a player's rating is shown in (getTier): cards, the draft board, share cards and Mystery hints.
import { test } from "node:test";
import assert from "node:assert/strict";
import { getTier } from "@/domain/players/tiers";

test("a rating inside a tier's range is in that tier", () => {
  assert.equal(getTier(97).name, "Platinum");
  assert.equal(getTier(90).name, "Gold");
  assert.equal(getTier(80).name, "Silver");
});

test("a tier starts exactly at its minimum, and one point below is the next tier down", () => {
  assert.deepEqual(
    [95, 94, 88, 87, 78, 77, 70, 69].map((r) => getTier(r).name),
    ["Platinum", "Gold", "Gold", "Silver", "Silver", "Bronze", "Bronze", "White"],
  );
});

test("a rating below every range (0, negative) is White", () => {
  assert.equal(getTier(0).name, "White");
  assert.equal(getTier(-5).name, "White");
});

test("a rating that isn't a number is White", () => {
  assert.equal(getTier(Number.NaN).name, "White");
});

test(
  "a rating between two tiers' ranges (87.5, 94.5, 77.5) is in one of those two tiers, never White",
  { todo: "violations.md: getTier puts ratings between tiers in White" },
  () => {
    // Ratings are whole numbers in the content today; a computed one (an average, a penalty) needn't be.
    const cases: [number, string[]][] = [
      [87.5, ["Silver", "Gold"]],
      [94.5, ["Gold", "Platinum"]],
      [77.5, ["Bronze", "Silver"]],
    ];
    for (const [rating, either] of cases)
      assert.ok(either.includes(getTier(rating).name), `${rating}: ${getTier(rating).name}`);
  },
);

test(
  "a rating above 99 (a boosted player) is Platinum, not White",
  { todo: "violations.md: getTier puts ratings between tiers in White" },
  () => {
    assert.equal(getTier(100).name, "Platinum");
  },
);
