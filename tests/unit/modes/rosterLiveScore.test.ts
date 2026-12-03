// A roster's live score outside a draft state (rosterLiveScore,
// src/domain/modes/liveScore.ts): the average effective rating of the filled
// slots plus chemistry, null with nobody yet. Mode-specific scoring is
// liveTeamScore's (tests/unit/modes/liveTeamScore).
// Invalid input: n/a, the roster is one the draft built.
import assert from "node:assert/strict";
import { test } from "node:test";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { rosterLiveScore } from "@/domain/modes/liveScore";
import { teamStrength } from "@/domain/simulation/simulation";
import type { Roster } from "@/domain/types";
import { entry, madeUpPlayer, namedRoster } from "../../helpers/draft";

// ── Happy ────────────────────────────────────────────────────────────

test("a full roster scores its team strength plus chemistry", () => {
  const r = namedRoster("Kobe Bryant", "Stephen Curry", "LeBron James", "Kevin Garnett", "Shaquille O'Neal");
  const score = rosterLiveScore(r, "hall-of-fame")!;
  assert.ok(Math.abs(score - (teamStrength(r) + chemistryBoost(r, "hall-of-fame"))) < 1e-9);
});

test("two players in their own slots score their average, empty slots left out", () => {
  const r: Roster = [null, entry(madeUpPlayer(84, ["SG"])), null, entry(madeUpPlayer(76, ["PF"])), null];
  assert.equal(rosterLiveScore(r, "hall-of-fame"), 80);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("an empty roster has no score", () => {
  assert.equal(rosterLiveScore([null, null, null, null, null], "hall-of-fame"), null);
});
