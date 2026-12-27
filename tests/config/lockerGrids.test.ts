// The locker's grids are even: every category's grid (jerseys, name colors, rings, courts) has its last row
// topped up with blank hooks, and the components lay the grids out with LOCKER_GRIDS' columns
// (src/domain/progression/lockerSlots.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JERSEYS } from "@/domain/players/jerseyIndex.generated";
import { itemCategory, jerseyGroupOf, LOCKER_GRIDS, lockerItems } from "@/domain/progression/lockerSlots";
import { NAME_COLORS, RINGS } from "@/domain/progression/cosmetics";
import { SOLID_NAMES } from "@/domain/progression/nameColors";
import { COURTS } from "@/domain/progression/courtStyles";
import { BANNERS } from "@/domain/progression/bannerStyles";
import { COSMETIC_TEAMS } from "@/domain/progression/franchises";

test("the components lay the grids out with those columns", () => {
  const picker = readFileSync("src/components/profile/AvatarPicker.tsx", "utf8");
  const courts = readFileSync("src/components/profile/CourtShop.tsx", "utf8");
  for (const [grid, source] of [
    ["jersey", picker],
    ["color", picker],
    ["ring", picker],
    ["ringSolid", picker],
    ["court", courts],
  ] as const) {
    const [phone, wide] = LOCKER_GRIDS[grid].columns;
    assert.ok(source.includes(`grid-cols-${phone} `) && source.includes(`sm:grid-cols-${wide}`), grid);
  }
});

test("every grid draws its empty hooks after its items", () => {
  const picker = readFileSync("src/components/profile/AvatarPicker.tsx", "utf8");
  const courts = readFileSync("src/components/profile/CourtShop.tsx", "utf8");
  for (const grid of ["jersey", "color", "ring", "ringSolid"]) assert.ok(picker.includes(`emptyHooks("${grid}"`), grid);
  assert.ok(courts.includes('emptyHooks("court"'));
});

test("each jersey group fills whole rows of 4 and 8: Galaxy, Diamond and Platinum", () => {
  const sizes = { platinum: 0, diamond: 0, galaxy: 0 };
  for (const v of JERSEYS) sizes[jerseyGroupOf(v.rating)]++;
  for (const [group, n] of Object.entries(sizes)) assert.equal(n % 8, 0, `${group}: ${n}`);
});

test("every category fills whole rows (names, banners and courts in 4s, rings in 8s but their Colors in 12s)", () => {
  const per = (slot: "color" | "ring" | "court" | "header", keys: string[]) => {
    const n: Record<string, number> = {};
    for (const k of keys) {
      const c = itemCategory(slot, k);
      n[c] = (n[c] ?? 0) + 1;
    }
    return n;
  };
  const row = { color: 4, ring: 8, court: 4, header: 4 } as const;
  for (const [slot, table] of [
    ["color", NAME_COLORS],
    ["ring", RINGS],
    ["court", COURTS],
    ["header", BANNERS],
  ] as const)
    for (const [cat, n] of Object.entries(per(slot, Object.keys(table))))
      assert.equal(n % (slot === "ring" && cat === "colors" ? 12 : row[slot]), 0, `${slot} ${cat}: ${n}`);
});

test("in Colors the rings are the twelve solids, one grid of them in the names' order; every multicolor ring is a team's or Premium", () => {
  assert.deepEqual(lockerItems("ring", "colors"), [SOLID_NAMES.map(([id]) => id)]);
  const multicolor = Object.keys(RINGS).filter((k) => RINGS[k].colors.length > 2);
  assert.ok(multicolor.every((k) => ["teams", "premium"].includes(itemCategory("ring", k))));
});

test("in Colors the banners are the twelve solids in the names' order; every multicolor banner is a team's or Premium", () => {
  assert.deepEqual(lockerItems("header", "colors"), [SOLID_NAMES.map(([id]) => id)]);
  const multicolor = Object.keys(BANNERS).filter((k) => BANNERS[k].colors.length > 2);
  assert.ok(multicolor.every((k) => ["teams", "premium"].includes(itemCategory("header", k))));
});

test("in Colors the names are solids only, one grid of them; every gradient name is Premium", () => {
  const solids = Object.keys(NAME_COLORS).filter((k) => itemCategory("color", k) === "colors");
  assert.deepEqual(lockerItems("color", "colors"), [solids]);
  assert.ok(solids.every((k) => NAME_COLORS[k].kind === "solid"));
  const gradients = Object.keys(NAME_COLORS).filter(
    (k) => NAME_COLORS[k].colors.length > 2 && NAME_COLORS[k].kind !== "team",
  );
  assert.ok(gradients.every((k) => itemCategory("color", k) === "premium"));
});

test("the teams are A to Z, 32 in all: the 30 franchises, the SuperSonics and the Bobcats", () => {
  const names = COSMETIC_TEAMS.map((t) => t.team);
  assert.equal(names.length, 32);
  assert.equal(names[0], "76ers");
  assert.deepEqual(
    COSMETIC_TEAMS.filter((t) => t.retro).map((t) => t.id),
    ["CHB", "SEA"],
  );
});

test("in Colors the courts are the twelve solids in the names' order; every other court is a kit's, a team's or Premium", () => {
  assert.deepEqual(lockerItems("court", "colors"), [SOLID_NAMES.map(([id]) => id)]);
  const others = Object.keys(COURTS).filter((k) => COURTS[k].kind !== "solid");
  assert.ok(others.every((k) => ["default", "teams", "premium"].includes(itemCategory("court", k))));
});
