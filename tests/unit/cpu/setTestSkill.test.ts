// The CPU arena's overrides: setTestSkill and setTestAdapt (src/domain/cpu/cpuBrain.ts). While a
// skill is set every CPU plays with it, whatever its level; null puts the
// levels back. Only the CPU arena (the learning scripts) calls it. Each level
// also has its own learned strategy, so the test sets one strategy for both too.
// Sad / invalid: n/a, a plain setter taking a Skill or null.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  brainBid,
  DEFAULT_STRATEGY,
  setTestAdapt,
  setTestSkill,
  setTestStrategy,
  type Skill,
} from "@/domain/cpu/cpuBrain";
import { resolveRound, settle } from "@/domain/draft/draft";
import { withSeed } from "@/domain/rng";
import { bid, freshDraft } from "../../helpers/coreCpu";

// No misjudgment, no wandering bids, no look-ahead and no rush: nothing random, so nothing that
// depends on the level's name (each level's random draws are keyed by it).
const PLAIN: Skill = { eye: 0, waste: 0, samples: 0, rush: 0 };

test("while a skill is set every level bids with it; set back to null, each level bids its own way again", () => {
  const s = freshDraft("sts", { difficulty: "rookie" });
  const ownRookie = brainBid(s, "rookie");
  const ownLegend = brainBid(s, "legend");
  setTestSkill(PLAIN);
  setTestStrategy(DEFAULT_STRATEGY);
  let rookieAsPlain;
  let legendAsPlain;
  try {
    rookieAsPlain = brainBid(s, "rookie");
    legendAsPlain = brainBid(s, "legend");
  } finally {
    setTestSkill(null);
    setTestStrategy(null);
  }
  assert.notDeepEqual(ownRookie, ownLegend, "the levels differ here");
  assert.deepEqual(rookieAsPlain, legendAsPlain, "both levels bid with the skill set");
  assert.notDeepEqual(rookieAsPlain, ownRookie, "the skill changed the Rookie's bid");
  assert.deepEqual(brainBid(s, "rookie"), ownRookie);
  assert.deepEqual(brainBid(s, "legend"), ownLegend);
});

test("while a reading strength is set the Legend reads its opponent that much; set back to null, as its style says", () => {
  // Drafts where the opponent has bid $1 three times, against the CPU's $3: well under the plain bid.
  const drafts = Array.from({ length: 6 }, (_, k) =>
    withSeed(`sta:${k}`, () => {
      let s = freshDraft(`sta:${k}`);
      for (let r = 0; r < 3 && s.phase === "bidding"; r++) s = settle(resolveRound(s, bid(1), bid(3)));
      return s;
    }),
  );
  const bids = (adapt: number | null) => {
    setTestAdapt(adapt);
    try {
      return drafts.map((s) => brainBid(s, "legend"));
    } finally {
      setTestAdapt(null);
    }
  };
  const own = bids(null);
  assert.deepEqual(bids(1), own, "the Legend reads fully on its own");
  assert.notDeepEqual(bids(0), own, "not reading changes some of its bids");
});
