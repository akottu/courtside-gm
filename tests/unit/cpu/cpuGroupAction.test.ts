// What a CPU-played seat does on the player up in a round-by-round group draft
// (cpuGroupAction, src/domain/cpu/groupBrain.ts): in Tag Team its share of the
// team's bid, in Read the Room a bid for the middle, otherwise its plain group
// bid. The server calls this for CPU seats, Online bots and GMs who went quiet.
import assert from "node:assert/strict";
import { test } from "node:test";
import { CPU_TIER_IDS } from "@/domain/cpu/cpu";
import { cpuGroupAction, groupBrainBid, roomBrainBid } from "@/domain/cpu/groupBrain";
import { createGroupDraft, startGroupRounds, type GroupState } from "@/domain/pvp/groupDraft";
import { createTagTeamDraft, teamCpuBid } from "@/domain/pvp/tagTeam";
import { getPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";
import { members } from "../../helpers/pvp";

const POOL = "modern-day";
const group = (seed: string, rule?: "median"): GroupState =>
  withSeed(seed, () => startGroupRounds(createGroupDraft(POOL, getPool(POOL), members(6), rule)));
const tag = (seed: string): GroupState =>
  withSeed(seed, () =>
    startGroupRounds(
      createTagTeamDraft(
        POOL,
        getPool(POOL),
        [0, 0, 1, 1].map((team, i) => ({ userId: `u${i}`, name: `GM ${i}`, team })),
      ),
    ),
  );

// ── Happy ────────────────────────────────────────────────────────────

test("in Read the Room every level bids for the middle, which isn't always its plain group bid", () => {
  let differs = 0;
  for (let k = 0; k < 10; k++) {
    const s = group(`action-room:${k}`, "median");
    for (const tier of CPU_TIER_IDS) {
      const a = cpuGroupAction(s, 1, tier);
      assert.deepEqual(a, roomBrainBid(s, 1, tier), `${tier}, draft ${k}`);
      if (JSON.stringify(a) !== JSON.stringify(groupBrainBid(s, 1, tier))) differs++;
    }
  }
  assert.ok(differs > 0, "the middle bid differs from the plain one somewhere");
});

test("in Tag Team every level puts in its share of what it would bid for the whole team", () => {
  for (let k = 0; k < 5; k++) {
    const s = tag(`action-tag:${k}`);
    for (const tier of CPU_TIER_IDS)
      assert.deepEqual(
        cpuGroupAction(s, 1, tier),
        teamCpuBid(s, 1, (view, team) => groupBrainBid(view, team, tier)),
        `${tier}, draft ${k}`,
      );
  }
});

// ── Sad ──────────────────────────────────────────────────────────────

test("in a plain group draft (Playoff Run) every level makes its plain group bid", () => {
  for (let k = 0; k < 5; k++) {
    const s = group(`action-plain:${k}`);
    for (const tier of CPU_TIER_IDS)
      assert.deepEqual(cpuGroupAction(s, 2, tier), groupBrainBid(s, 2, tier), `${tier}, draft ${k}`);
  }
});

// ── Invalid ──────────────────────────────────────────────────────────

test("a finished draft gets a pass, whichever mode it is", () => {
  for (const s of [group("action-done-room", "median"), tag("action-done-tag"), group("action-done-plain")]) {
    assert.deepEqual(cpuGroupAction({ ...s, done: true }, 0, "legend"), { passed: true, amount: 0 });
  }
});
