// The color tier a player's rating is shown in (getTier): cards, the draft board, share cards and Mystery hints.
// Seven metals for NBA seasons (Galaxy 99 down to Iron 50-64), then four matte colors below 50 for
// celebrities and characters, Quartz at the bottom.
import { test } from "node:test";
import assert from "node:assert/strict";
import { getTier } from "@/domain/players/tiers";

test("a rating inside a tier's range is in that tier", () => {
  assert.deepEqual(
    [97, 92, 87, 80, 70, 57, 47, 42, 37, 20].map((r) => getTier(r).name),
    ["Diamond", "Platinum", "Gold", "Silver", "Bronze", "Iron", "Sapphire", "Jade", "Ruby", "Quartz"],
  );
});

test("a 99 is Galaxy, a tier of its own", () => {
  assert.equal(getTier(99).name, "Galaxy");
});

test("a tier starts exactly at its minimum, and one point below is the next tier down", () => {
  assert.deepEqual(
    [99, 98, 95, 94, 90, 89, 85, 84, 75, 74, 65, 64, 50, 49, 45, 44, 40, 39, 35, 34].map((r) => getTier(r).name),
    [
      "Galaxy",
      "Diamond",
      "Diamond",
      "Platinum",
      "Platinum",
      "Gold",
      "Gold",
      "Silver",
      "Silver",
      "Bronze",
      "Bronze",
      "Iron",
      "Iron",
      "Sapphire",
      "Sapphire",
      "Jade",
      "Jade",
      "Ruby",
      "Ruby",
      "Quartz",
    ],
  );
});

test("a rating below every range (0, negative) is Quartz, the bottom tier", () => {
  assert.equal(getTier(0).name, "Quartz");
  assert.equal(getTier(-5).name, "Quartz");
});

test("a rating that isn't a number is Quartz, the bottom tier", () => {
  assert.equal(getTier(Number.NaN).name, "Quartz");
});

test(
  "a rating between two tiers' ranges (89.5, 94.5, 64.5) is in one of those two tiers, never the bottom one",
  { todo: "violations.md: getTier puts ratings between tiers in the bottom tier" },
  () => {
    // Ratings are whole numbers in the content today; a computed one (an average, a penalty) needn't be.
    const cases: [number, string[]][] = [
      [89.5, ["Gold", "Platinum"]],
      [94.5, ["Platinum", "Diamond"]],
      [64.5, ["Iron", "Bronze"]],
    ];
    for (const [rating, either] of cases)
      assert.ok(either.includes(getTier(rating).name), `${rating}: ${getTier(rating).name}`);
  },
);

test(
  "a rating above 100 (a boosted player) is Galaxy, not Quartz",
  { todo: "violations.md: getTier puts ratings between tiers in the bottom tier" },
  () => {
    assert.equal(getTier(101).name, "Galaxy");
  },
);
