// Which Gauntlet format a group plays (isElimination, src/domain/pvp/groupGauntlet.ts):
// groups from Nov 25 2026 on carry `elimination`; older ones keep the legacy rules.
// Sad path: a legacy group. Invalid input: no Gauntlet at all.
import assert from "node:assert/strict";
import { test } from "node:test";
import { isElimination, type GauntletState } from "@/domain/pvp/groupGauntlet";
import { eliminationField } from "../../helpers/pvp";

test("a Gauntlet with elimination info plays the elimination format", () => {
  assert.equal(isElimination(eliminationField(4)), true);
});

test("a Gauntlet from before the elimination format (no elimination info) plays the legacy rules", () => {
  const legacy: GauntletState = { ...eliminationField(4), elimination: undefined };

  assert.equal(isElimination(legacy), false);
});

test("no Gauntlet (null or undefined) is not an elimination Gauntlet", () => {
  assert.equal(isElimination(null), false);
  assert.equal(isElimination(undefined), false);
});
