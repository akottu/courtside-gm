/**
 * Action: a daily puzzle play or a finished group game becomes a row in the
 * admin Recent activity feed (toPuzzleActivity, toGroupActivity in
 * src/domain/site/activityFeed.ts): who played, what, and how it went.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { toGroupActivity, toPuzzleActivity, type GroupRowIn } from "@/domain/site/activityFeed";

const AT = "2026-12-06T15:00:00.000Z";
const ME = { name: "Ana", avatar: null };

// ── Happy path ────────────────────────────────────────────────────────────────

test("a solved daily Perfect Team puzzle shows its score and rating move, marked daily", () => {
  const g = toPuzzleActivity(
    {
      source: "perfect-team",
      user_id: "u1",
      puzzle_id: "d~2026-12-06",
      score: 88.34,
      result: 1,
      rating_change: 14,
      created_at: AT,
    },
    ME,
    "person",
  );
  assert.deepEqual(
    [g.mode, g.won, g.score, g.ratingChange, g.daily, g.pool, g.detail, g.name, g.at],
    ["perfect-team", true, "score 88.3", 14, true, null, "Daily puzzle, 2026-12-06", "Ana", AT],
  );
});

test("a Beat the Number win shows the series from the player's side, and the cost against par", () => {
  const g = toPuzzleActivity(
    {
      source: "beat-the-number",
      day: "2026-12-06",
      user_id: "u1",
      cost: 18,
      won: true,
      series_result: "4-1",
      par: 20,
      created_at: AT,
    },
    ME,
    "person",
  );
  assert.deepEqual([g.won, g.score, g.detail], [true, "4-1", "$18 for the five, par $20 · 2026-12-06"]);
});

test("a Rescue Job loss shows the series loser-first and both teams' scores", () => {
  const g = toPuzzleActivity(
    {
      source: "rescue-job",
      day: "2026-12-06",
      user_id: "u1",
      won: false,
      series_result: "4-2",
      team_score: 80.04,
      cpu_score: 83.46,
      created_at: AT,
    },
    ME,
    "ai",
  );
  assert.deepEqual([g.won, g.score, g.teamRating, g.oppRating, g.who], [false, "2-4", 80, 83.5, "ai"]);
});

test("a finished Sealed List shows each person's place out of the field, linking to the group", () => {
  const group: GroupRowIn = { id: "g1", mode: "sealed-list", category: "modern-day", last_move_at: AT };
  const g = toGroupActivity(group, { user_id: "u1", name: "Seat name", place: 2, rating_change: 9 }, 8, ME, "person");
  assert.deepEqual(
    [g.mode, g.pool, g.won, g.score, g.opponent, g.ratingChange, g.href, g.name, g.at],
    ["group:sealed-list", "modern-day", false, "2nd of 8", "7 other GMs", 9, "/group/g1", "Ana", AT],
  );
});

test("in Tag Team a person's result is their team's", () => {
  const group: GroupRowIn = { id: "g2", mode: "tag-team", category: "modern-day", last_move_at: AT };
  const won = toGroupActivity(group, { user_id: "u1", name: "A", place: 1, rating_change: null }, 4, ME, "person");
  const lost = toGroupActivity(group, { user_id: "u2", name: "B", place: 2, rating_change: null }, 4, ME, "person");
  assert.deepEqual([won.won, won.score, lost.won, lost.score], [true, "team won", false, "team lost"]);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("a Higher or Lower run has no winner: it shows the streak", () => {
  const g = toPuzzleActivity(
    { source: "higher-lower", id: 7, user_id: "u1", daily: false, streak: 12, created_at: AT },
    ME,
    "person",
  );
  assert.deepEqual(
    [g.won, g.score, g.daily, g.detail, g.id],
    [null, "streak 12", false, "Practice run", "higher-lower:7"],
  );
});

test("a drawn Perfect Team puzzle has no winner, and a practice one names its pool", () => {
  const g = toPuzzleActivity(
    {
      source: "perfect-team",
      user_id: "u1",
      puzzle_id: "modern-day~3",
      score: 80,
      result: 0.5,
      rating_change: 0,
      created_at: AT,
    },
    ME,
    "person",
  );
  assert.deepEqual([g.won, g.pool, g.daily, g.detail], [null, "modern-day", false, "Practice puzzle #3"]);
});

test("a guest in a group game (no profile) is shown by their seat name; a group with no place has no winner", () => {
  const group: GroupRowIn = { id: "g3", mode: "gauntlet", category: "modern-day", last_move_at: AT };
  const g = toGroupActivity(
    group,
    { user_id: "guest-1", name: "Visitor", place: null, rating_change: null },
    2,
    undefined,
    "person",
  );
  assert.deepEqual(
    [g.name, g.won, g.score, g.opponent, g.mode],
    ["Visitor", null, "no place", "1 other GM", "group:gauntlet"],
  );
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("places past 10 get the right suffix: 11th, 12th, 13th, then 21st", () => {
  const group: GroupRowIn = { id: "g4", mode: "playoff-run", category: "modern-day", last_move_at: AT };
  const scores = [11, 12, 13, 21, 22, 23].map(
    (place) => toGroupActivity(group, { user_id: "u", name: "A", place, rating_change: null }, 30, ME, "person").score,
  );
  assert.deepEqual(scores, ["11th of 30", "12th of 30", "13th of 30", "21st of 30", "22nd of 30", "23rd of 30"]);
});
