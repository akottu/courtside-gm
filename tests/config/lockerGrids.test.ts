// The locker's grids are even: jerseys, name colors, rings and courts each fill whole rows on a phone and
// on a wider screen, counting the tile before them (No ring, Plain white, No court) and the jerseys' empty hooks. LOCKER_GRIDS in
// src/domain/progression/lockerSlots.ts; the components' grid classes match it (checked below too).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { AVATAR_JERSEYS } from "@/domain/players/jerseyAvatar";
import { NAME_COLORS, RINGS } from "@/domain/progression/cosmetics";
import { emptyJerseyHooks, LOCKER_GRIDS } from "@/domain/progression/lockerSlots";
import { COURTS } from "@/domain/progression/premiumCosmetics";

const ITEMS = {
  jersey: AVATAR_JERSEYS.length,
  color: Object.keys(NAME_COLORS).length,
  ring: Object.keys(RINGS).length,
  court: Object.keys(COURTS).length,
};

test("every locker grid's last row is full on a phone and on a wider screen", () => {
  for (const [grid, items] of Object.entries(ITEMS)) {
    const { columns, extra } = LOCKER_GRIDS[grid as keyof typeof ITEMS];
    // The jerseys' last row is topped up with empty hooks; the other grids fill their rows as they are.
    const tiles = items + extra + (grid === "jersey" ? emptyJerseyHooks(items) : 0);
    for (const n of columns) assert.equal(tiles % n, 0, `${grid}: ${tiles} tiles in rows of ${n}`);
  }
});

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

test("the picker draws the empty hooks after the jerseys", () => {
  const picker = readFileSync("src/components/profile/AvatarPicker.tsx", "utf8");
  assert.ok(picker.includes("emptyJerseyHooks("));
});
