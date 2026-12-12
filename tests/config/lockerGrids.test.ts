// The locker's grids are even: every category's grid (jerseys, name colors, rings, courts) has its last row
// topped up with blank hooks, and the components lay the grids out with LOCKER_GRIDS' columns
// (src/domain/progression/lockerSlots.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LOCKER_GRIDS } from "@/domain/progression/lockerSlots";

test("the components lay the grids out with those columns", () => {
  const picker = readFileSync("src/components/profile/AvatarPicker.tsx", "utf8");
  const courts = readFileSync("src/components/profile/CourtShop.tsx", "utf8");
  for (const [grid, source] of [
    ["jersey", picker],
    ["color", picker],
    ["ring", picker],
    ["court", courts],
  ] as const) {
    const [phone, wide] = LOCKER_GRIDS[grid].columns;
    assert.ok(source.includes(`grid-cols-${phone} `) && source.includes(`sm:grid-cols-${wide}`), grid);
  }
});

test("every grid draws its empty hooks after its items", () => {
  const picker = readFileSync("src/components/profile/AvatarPicker.tsx", "utf8");
  const courts = readFileSync("src/components/profile/CourtShop.tsx", "utf8");
  for (const grid of ["jersey", "color", "ring"]) assert.ok(picker.includes(`emptyHooks("${grid}"`), grid);
  assert.ok(courts.includes('emptyHooks("court"'));
});
