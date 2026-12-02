// The CPU tuner's override: setTestSkill (src/domain/cpu/cpuBrain.ts). While a
// skill is set every CPU plays with it, whatever its level; null puts the
// levels back. Only the CPU arena (tuning scripts) calls it.
// Sad / invalid: n/a, a plain setter taking a Skill or null.
import assert from "node:assert/strict";
import { test } from "node:test";
import { brainBid, setTestSkill, skillAt } from "@/domain/cpu/cpuBrain";
import { freshDraft } from "../../helpers/coreCpu";

test("while a skill is set every level bids with it; set back to null, each level bids its own way again", () => {
  const s = freshDraft("sts", { difficulty: "rookie" });
  const ownRookie = brainBid(s, "rookie");
  const ownLegend = brainBid(s, "legend");
  setTestSkill(skillAt(1));
  let rookieAsSharp;
  try {
    rookieAsSharp = brainBid(s, "rookie");
  } finally {
    setTestSkill(null);
  }
  assert.notDeepEqual(ownRookie, ownLegend, "the levels differ here");
  // A Legend's sharpness is 1 too, and with no misjudgment the tier name doesn't matter.
  assert.deepEqual(rookieAsSharp, ownLegend);
  assert.deepEqual(brainBid(s, "rookie"), ownRookie);
});
