/**
 * Action: a CPU level's colour by id (cpuTierColor, src/domain/cpu/cpu.ts),
 * used by the Gauntlet ladder and the Playoff Run bracket. Each level has its
 * own colour, the old ids easy/medium/hard show their new level's, and anything
 * else is grey.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { CPU_TIER_IDS, cpuTierColor } from "@/domain/cpu/cpu";

const GREY = cpuTierColor(undefined);

// ── Happy path ────────────────────────────────────────────────────────────────

test("every CPU level has a colour of its own, none of them the unknown grey", () => {
  const colours = CPU_TIER_IDS.map((id) => cpuTierColor(id));
  colours.forEach((c, i) => {
    assert.match(c, /^#[0-9a-f]{6}$/, CPU_TIER_IDS[i]);
    assert.notEqual(c, GREY, `${CPU_TIER_IDS[i]} is grey`);
  });
  assert.equal(new Set(colours).size, CPU_TIER_IDS.length, "two levels share a colour");
});

test("the old ids show the colour of the level they became: easy Rookie, medium Starter, hard All-NBA", () => {
  assert.equal(cpuTierColor("easy"), cpuTierColor("rookie"));
  assert.equal(cpuTierColor("medium"), cpuTierColor("starter"));
  assert.equal(cpuTierColor("hard"), cpuTierColor("superstar"));
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("a level id it doesn't know is grey", () => {
  assert.equal(cpuTierColor("mystery-tier"), GREY);
  assert.equal(cpuTierColor("Legend"), GREY, "ids are lower-case");
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("no id (null, undefined or empty) is grey", () => {
  for (const id of [null, undefined, ""]) assert.equal(cpuTierColor(id), GREY, String(id));
  assert.match(GREY, /^#[0-9a-f]{6}$/);
});

test(
  "names every object has ('toString', 'constructor') are grey, not a function",
  { todo: "violations.md: Object built-in names pass as ids" },
  () => {
    for (const id of ["toString", "constructor"]) assert.equal(cpuTierColor(id), GREY, id);
  },
);
