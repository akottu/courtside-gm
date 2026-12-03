/**
 * Action: the activity feed (/admin/activity) marks a saved game as the Daily
 * Draft (isDailyDraft, also toActivityGame's `daily`): a Standard game vs the
 * CPU on the pool that was the Daily Draft on the Eastern day it was played,
 * and not a weekly challenge game.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { dailyTheme } from "@/domain/progression/dailyThemes";
import { isDailyDraft, toActivityGame } from "@/domain/site/activityFeed";
import { savedGameRow } from "../../helpers/site";

/** Mid-afternoon in New York on 2 December 2026. */
const AT = "2026-12-02T20:00:00Z";
const POOL = dailyTheme(new Date(AT)).theme.id;
const game = { mode: "cpu", category: POOL, played_at: AT, challenge_week: null };

// ── Happy path ────────────────────────────────────────────────────────────────

test("a Standard game on that day's Daily Draft pool is the Daily Draft", () => {
  assert.equal(isDailyDraft(game), true);
  assert.equal(toActivityGame(savedGameRow(game), undefined, "person").daily, true);
});

test("a game played late in the evening Eastern counts for that Eastern day, not the UTC one", () => {
  // 04:30 UTC on 3 December is 11:30pm on 2 December in New York.
  assert.equal(isDailyDraft({ ...game, played_at: "2026-12-03T04:30:00Z" }), true);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("the same pool the next day isn't the Daily Draft", () => {
  const next = "2026-12-03T20:00:00Z";
  assert.notEqual(dailyTheme(new Date(next)).theme.id, POOL, "starting state: a different pool the next day");
  assert.equal(isDailyDraft({ ...game, played_at: next }), false);
});

test("another mode on the Daily Draft pool isn't the Daily Draft", () => {
  assert.equal(isDailyDraft({ ...game, mode: "gauntlet" }), false);
  assert.equal(isDailyDraft({ ...game, mode: "pvp_async" }), false);
});

test("a weekly challenge game on the Daily Draft pool isn't the Daily Draft", () => {
  assert.equal(isDailyDraft({ ...game, challenge_week: "2026-11-30" }), false);
  assert.equal(
    toActivityGame(savedGameRow({ ...game, challenge_week: "2026-11-30" }), undefined, "person").daily,
    false,
  );
});

test("a Standard game on another pool that day isn't the Daily Draft", () => {
  const other = POOL === "modern-day" ? "all-decades" : "modern-day";
  assert.equal(isDailyDraft({ ...game, category: other }), false);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("an unknown pool id isn't the Daily Draft", () => {
  assert.equal(isDailyDraft({ ...game, category: "no-such-pool" }), false);
});
