/**
 * Action: how a group mode plays, step by step (groupRules,
 * src/domain/modes/groupRules): what its page and the game's Rules button show.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { groupRules } from "@/domain/modes/groupRules";
import { STARTING_BUDGET } from "@/domain/types";
import { TAG_TEAM_BUDGET } from "@/domain/pvp/tagTeam";

// ── Happy ────────────────────────────────────────────────────────────

test("Sealed List's lists settle the draft by the highest bid, everyone plays everyone, then the playoffs", () => {
  const steps = groupRules("sealed-list");
  assert.ok(steps);
  assert.deepEqual(
    steps.map((s) => s.title),
    [
      "Everyone gets the same pool",
      "Hand in your list",
      "The lists settle the draft",
      "Everyone plays everyone",
      "Then the playoffs",
    ],
  );
  assert.match(steps[0].text, new RegExp(`\\$${STARTING_BUDGET} each`));
});

test("Read the Room is one player at a time with the middle bid winning; Tag Team's steps carry the team budget and say bids add up", () => {
  assert.deepEqual(
    groupRules("read-the-room")?.map((s) => s.title),
    [
      "Everyone gets the same pool",
      "One player at a time, bids hidden",
      "The middle bid wins",
      "See the room, then go again",
      "Everyone plays everyone",
    ],
  );
  const tag = groupRules("tag-team") ?? [];
  assert.match(tag[0]?.text ?? "", new RegExp(`\\$${TAG_TEAM_BUDGET}`));
  assert.equal(tag[1]?.title, "Your bids add up");
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a group mode without written steps has none (no Rules button)", () => {
  assert.equal(groupRules("playoff-run"), null);
  assert.equal(groupRules("gauntlet"), null);
});

// ── Invalid ──────────────────────────────────────────────────────────

test("no mode, or one that doesn't exist, has no steps", () => {
  assert.equal(groupRules(null), null);
  assert.equal(groupRules(undefined), null);
  assert.equal(groupRules("no-such-mode"), null);
});
