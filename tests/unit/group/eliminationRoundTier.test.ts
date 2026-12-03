// The CPU tier shown for an elimination round (eliminationRoundTier,
// src/domain/pvp/groupGauntlet.ts; the group screen): the tier stored on that
// round's spec when it opened, else the legacy one-tier-per-round ladder.
import assert from "node:assert/strict";
import { test } from "node:test";
import { eliminationRoundTier, type GauntletState } from "@/domain/pvp/groupGauntlet";
import { eliminationField } from "../../helpers/pvp";

const withRounds = (rounds: GauntletState["rounds"]): GauntletState => ({ ...eliminationField(8), rounds });

test("a round's tier is the one stored on its spec: round 2 at Starter shows Starter", () => {
  const g = withRounds([
    { category: "modern-day", difficulty: "rookie" },
    { category: "modern-day", difficulty: "starter" },
  ]);

  assert.equal(eliminationRoundTier(g, 2).name, "Starter");
});

test("a round with no spec yet falls back to one tier per round: round 3 shows Starter", () => {
  const g = withRounds([{ category: "modern-day", difficulty: "legend" }]);

  assert.equal(eliminationRoundTier(g, 3).difficulty, "starter");
});

test("a round number outside the ladder (0, or 12 with no spec) shows Rookie or Legend", () => {
  const g = withRounds([{ category: "modern-day", difficulty: "pro" }]);

  assert.equal(eliminationRoundTier(g, 0).difficulty, "rookie");
  assert.equal(eliminationRoundTier(g, 12).difficulty, "legend");
});
