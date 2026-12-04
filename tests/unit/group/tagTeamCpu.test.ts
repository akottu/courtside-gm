// A CPU GM's bid in Tag Team (teamsAsSeats, teamCpuBid; src/domain/pvp/tagTeam.ts):
// the CPU judges the player for the whole team, on a view with one seat per
// team scaled to a standard $25 draft, then puts in its share of that bid.
import assert from "node:assert/strict";
import { test } from "node:test";
import { startGroupRounds, type GroupState } from "@/domain/pvp/groupDraft";
import { createTagTeamDraft, teamCpuBid, teamsAsSeats } from "@/domain/pvp/tagTeam";
import { getPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";
import { STARTING_BUDGET } from "@/domain/types";

const tag = (seed: string, split: number[]): GroupState =>
  withSeed(seed, () =>
    startGroupRounds(
      createTagTeamDraft(
        "modern-day",
        getPool("modern-day"),
        split.map((team, i) => ({ userId: `u${i}`, name: `GM ${i}`, team })),
      ),
    ),
  );

// ── Happy ────────────────────────────────────────────────────────────

test("the CPU's view is one seat per team, with the team's roster and its money scaled to a $25 draft", () => {
  const view = teamsAsSeats(tag("tag-view", [0, 0, 1]));
  assert.equal(view.seats.length, 2);
  assert.deepEqual(
    view.seats.map((s) => s.budget),
    [STARTING_BUDGET, STARTING_BUDGET],
  );
  assert.equal(view.teams, undefined);
  assert.deepEqual([...view.priority].sort(), [0, 1]);
});

test("a CPU GM puts in its share: half the team's bid when it holds half the money", () => {
  const s = tag("tag-share", [0, 0, 1, 1]);
  // The team as a whole would bid $5 of a standard $25, which is $20 of the team's $100.
  const mine = teamCpuBid(s, 0, () => ({ passed: false, amount: 5 }));
  assert.deepEqual(mine, { passed: false, amount: 10 });
});

// ── Sad ──────────────────────────────────────────────────────────────

test("when the team would pass, so does the CPU; with no money it bids $0", () => {
  const s = tag("tag-pass", [0, 1]);
  assert.deepEqual(
    teamCpuBid(s, 0, () => ({ passed: true, amount: 0 })),
    { passed: true, amount: 0 },
  );
  const broke = { ...s, seats: s.seats.map((x, i) => (i === 0 ? { ...x, budget: 0 } : x)) };
  assert.deepEqual(
    teamCpuBid(broke, 0, () => ({ passed: false, amount: 9 })),
    { passed: false, amount: 0 },
  );
});

// ── Invalid ──────────────────────────────────────────────────────────

test("never more than its own money, and nothing for a seat that isn't on a team", () => {
  const s = tag("tag-cap", [0, 1]);
  assert.deepEqual(
    teamCpuBid(s, 0, () => ({ passed: false, amount: 99 })),
    { passed: false, amount: 100 },
  );
  assert.deepEqual(
    teamCpuBid({ ...s, teams: undefined }, 0, () => ({ passed: false, amount: 5 })),
    { passed: true, amount: 0 },
  );
});
