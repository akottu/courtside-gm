// A court's or banner's trim (trimOf in src/domain/progression/cosmeticTiers): from tier II a metal edge, silver,
// gold, diamond, then prism, so the tier reads at a glance even held still.
import assert from "node:assert/strict";
import { test } from "node:test";
import { TIERS, trimOf, TRIM_LABELS } from "@/domain/progression/cosmeticTiers";

test("tiers II to V each have their own metal, in order", () => {
  assert.deepEqual(
    TIERS.map((t) => trimOf(t)),
    [null, "silver", "gold", "diamond", "prism"],
  );
});

test("tier I has no trim", () => {
  assert.equal(trimOf(1), null);
});

test("every metal has a label for the locker, and no two tiers share one", () => {
  const metals = TIERS.map((t) => trimOf(t)).filter((m) => m !== null);
  assert.equal(new Set(metals).size, metals.length);
  for (const m of metals) assert.match(TRIM_LABELS[m!], /trim$/);
});
