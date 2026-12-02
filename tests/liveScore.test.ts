import assert from "node:assert/strict";
import { test } from "node:test";
import {
  advanceAfterReveal,
  awardNextFreePlayer,
  createDraft,
  createModeDraft,
  placeUserPick,
  submitUserAction,
  type DraftState,
} from "@/domain/draft/draft";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { blacktopTeamStrength, BLACKTOP_BUDGET, BLACKTOP_POOL_SIZE } from "@/domain/modes/blacktop";
import { liveTeamScore, rosterLiveScore } from "@/domain/modes/liveScore";
import { getPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";
import { teamStrength } from "@/domain/simulation/simulation";

/** Plays a draft out with simple bids, keeping every state so partial rosters can be checked. */
function playOut(start: DraftState): DraftState[] {
  const states = [start];
  let s = start;
  for (let guard = 0; guard < 1000 && s.phase !== "done"; guard++) {
    if (s.phase === "bidding") s = submitUserAction(s, { passed: false, amount: Math.min(s.userBudget, 4) });
    else if (s.phase === "revealing") s = advanceAfterReveal(s);
    else if (s.phase === "placing") s = placeUserPick(s, s.placementOptions![0]);
    else if (s.phase === "auto-awarding") s = awardNextFreePlayer(s);
    states.push(s);
  }
  assert.equal(s.phase, "done");
  return states;
}

test("before anyone is won, neither side has a team score", () => {
  const s = withSeed("live-empty", () => createDraft("hall-of-fame", getPool("hall-of-fame")));
  assert.equal(liveTeamScore(s, "user"), null);
  assert.equal(liveTeamScore(s, "cpu"), null);
});

test("a finished standard draft's live score is its final team score", () => {
  const states = withSeed("live-final", () => playOut(createDraft("hall-of-fame", getPool("hall-of-fame"))));
  const end = states[states.length - 1];
  for (const side of ["user", "cpu"] as const) {
    const roster = side === "user" ? end.userRoster : end.cpuRoster;
    const final = teamStrength(roster) + chemistryBoost(roster, end.category);
    assert.ok(Math.abs(liveTeamScore(end, side)! - final) < 1e-9, side);
  }
});

test("mid-draft, the score counts only the players won so far", () => {
  const states = withSeed("live-mid", () => playOut(createDraft("hall-of-fame", getPool("hall-of-fame"))));
  const mid = states.find((s) => s.userRoster.filter(Boolean).length === 2)!;
  const won = mid.userRoster.filter(Boolean).length;
  assert.equal(won, 2);
  // Empty slots aren't zeros: two 90s make about 90, not 36.
  const score = liveTeamScore(mid, "user")!;
  const ratings = mid.userRoster.filter(Boolean).map((e) => e!.player.rating);
  assert.ok(score > Math.min(...ratings) - 10 && score < Math.max(...ratings) + 10, `${score} vs ${ratings}`);
  assert.equal(score, rosterLiveScore(mid.userRoster, mid.category));
});

test("Blacktop uses its own scoring", () => {
  const states = withSeed("live-bt", () =>
    playOut(
      createModeDraft({
        category: "legends",
        pool: getPool("legends").slice(0, BLACKTOP_POOL_SIZE),
        difficulty: "starter",
        rules: "blacktop",
        userBudget: BLACKTOP_BUDGET,
        cpuBudget: BLACKTOP_BUDGET,
      }),
    ),
  );
  const end = states[states.length - 1];
  assert.equal(liveTeamScore(end, "user"), blacktopTeamStrength(end.userRoster, end.category));
});
