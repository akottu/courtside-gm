// The locker's grids are even: every category's grid (jerseys, name colors, rings, courts) has its last row
// topped up with blank hooks, and the components lay the grids out with LOCKER_GRIDS' columns
// (src/domain/progression/lockerSlots.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JERSEYS } from "@/domain/players/jerseyIndex.generated";
import {
  isGradientItem,
  itemCategory,
  jerseyGroupOf,
  LOCKER_GRIDS,
  lockerItems,
} from "@/domain/progression/lockerSlots";
import { COLOR_FAMILIES, FAMILY_OF, NAME_COLORS, RINGS } from "@/domain/progression/cosmetics";
import { COURT_FAMILY, COURTS, HEADERS } from "@/domain/progression/premiumCosmetics";
import { COSMETIC_TEAMS } from "@/domain/progression/franchises";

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

test("each jersey group fills whole rows of 4 and 8: Galaxy, Diamond and Platinum", () => {
  const sizes = { platinum: 0, diamond: 0, galaxy: 0 };
  for (const v of JERSEYS) sizes[jerseyGroupOf(v.rating)]++;
  for (const [group, n] of Object.entries(sizes)) assert.equal(n % 8, 0, `${group}: ${n}`);
});

test("every category fills whole rows (names and banners in 4s, rings in 8s, courts in 4s), but Colors rings (a row per family) and Colors courts (a pair per family)", () => {
  const per = (slot: "color" | "ring" | "court" | "header", keys: string[]) => {
    const n: Record<string, number> = {};
    for (const k of keys) {
      const c = itemCategory(slot, k);
      // Banners' Colors are two grids: the solids, then the gradients.
      const g = c === "colors" && slot === "header" ? `${c}-${isGradientItem(slot, k)}` : c;
      n[g] = (n[g] ?? 0) + 1;
    }
    return n;
  };
  const row = { color: 4, ring: 8, court: 4, header: 4 } as const;
  for (const [slot, table] of [
    ["color", NAME_COLORS],
    ["ring", RINGS],
    ["court", COURTS],
    ["header", HEADERS],
  ] as const)
    for (const [cat, n] of Object.entries(per(slot, Object.keys(table))))
      if (!((slot === "ring" || slot === "court") && cat === "colors"))
        assert.equal(n % row[slot], 0, `${slot} ${cat}: ${n}`);
});

test("in Colors every name color and ring has a color family, each led by its one solid; a ring family fits one row", () => {
  for (const [slot, table] of [
    ["color", NAME_COLORS],
    ["ring", RINGS],
  ] as const) {
    const inColors = Object.keys(table).filter((k) => itemCategory(slot, k) === "colors");
    assert.deepEqual(
      inColors.filter((k) => !FAMILY_OF[slot][k]),
      [],
      `${slot}: every Colors item has a family`,
    );
    for (const group of lockerItems(slot, "colors")) {
      assert.equal(group.filter((k) => !isGradientItem(slot, k)).length, 1, `${slot} ${group[0]}: one solid`);
      assert.ok(!isGradientItem(slot, group[0]), `${slot} ${group[0]}: the solid first`);
      if (slot === "ring") assert.ok(group.length <= 8, `${group[0]}: ${group.length}`);
    }
  }
  // Name colors: each family is a solid and its gradient.
  assert.deepEqual(
    lockerItems("color", "colors").map((g) => g.length),
    COLOR_FAMILIES.filter((f) => f !== "silver").map(() => 2),
  );
  assert.equal(lockerItems("ring", "colors").length, COLOR_FAMILIES.length);
});

test("the teams are A to Z, the Vancouver Grizzlies beside the Grizzlies, 40 in all", () => {
  const names = COSMETIC_TEAMS.map((t) => t.team);
  assert.equal(names.length, 40);
  assert.equal(names[0], "76ers");
  assert.equal(names[names.indexOf("Grizzlies") + 1], "Vancouver Grizzlies");
});

test("in Colors every court has a color family, each family exactly one solid and one gradient, in the rings' family order, then black", () => {
  const inColors = Object.keys(COURTS).filter((k) => itemCategory("court", k) === "colors");
  assert.deepEqual(
    inColors.filter((k) => !COURT_FAMILY[k]),
    [],
  );
  const families = Array.from(new Set(Object.values(COURT_FAMILY)));
  assert.deepEqual(families, [...COLOR_FAMILIES, "black"]);
  for (const f of families) {
    const ids = inColors.filter((k) => COURT_FAMILY[k] === f);
    assert.deepEqual(ids.map((id) => isGradientItem("court", id)).sort(), [false, true], f);
  }
});
