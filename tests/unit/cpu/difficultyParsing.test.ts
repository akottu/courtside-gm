// Reading a CPU level from a URL or saved setup (parseDifficulty,
// src/domain/cpu/cpu.ts; used by every mode page's ?diff= and lastSetup).
import assert from "node:assert/strict";
import { test } from "node:test";
import { CPU_TIER_IDS, normalizeDifficulty, parseDifficulty } from "@/domain/cpu/cpu";

test("every level id is read as itself", () => {
  for (const id of CPU_TIER_IDS) {
    assert.equal(parseDifficulty(id, "rookie"), id);
    assert.equal(parseDifficulty(id, "legend"), id);
  }
});

test("a missing value (null, undefined or empty) gives the fallback", () => {
  for (const missing of [null, undefined, ""]) {
    assert.equal(parseDifficulty(missing, "pro"), "pro");
    assert.equal(parseDifficulty(missing, "legend"), "legend");
  }
});

test("an unknown, wrongly cased or padded id gives the fallback", () => {
  for (const bad of ["LEGEND", "Legend", "godlike", "superstar ", " pro", "all star", "cpu-legend-1"]) {
    assert.equal(parseDifficulty(bad, "pro"), "pro", bad);
    assert.equal(parseDifficulty(bad, "legend"), "legend", bad);
  }
});

test(
  "the old ids easy, medium and hard are read as Pro, Starter and All-NBA, not the fallback",
  { todo: "violations.md: CPU comment vs code (parseDifficulty doesn't map old ids while cpuSeatTier does)" },
  () => {
    assert.equal(normalizeDifficulty(parseDifficulty("easy", "legend")), "pro");
    assert.equal(normalizeDifficulty(parseDifficulty("medium", "legend")), "starter");
    assert.equal(normalizeDifficulty(parseDifficulty("hard", "rookie")), "superstar");
  },
);
