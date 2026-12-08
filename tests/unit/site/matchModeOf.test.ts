/**
 * Action: the mode a head-to-head games row was played in, for /admin/activity
 * (matchModeOf): every such row is saved as "pvp_async", so the feed finds its
 * finished match (this player in it, same pool, last move nearest the game).
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { matchModeOf, type MatchForFeed } from "@/domain/site/activityFeed";

const at = "2026-12-08T18:00:00.000Z";
const later = (min: number) => new Date(Date.parse(at) + min * 60_000).toISOString();
const row = { user_id: "u1", category: "journeymen", played_at: at };
const match = (over: Partial<MatchForFeed>): MatchForFeed => ({
  host_id: "u1",
  guest_id: "u2",
  category: "journeymen",
  mode: "stock-market",
  last_move_at: at,
  ...over,
});

// ── Happy path ────────────────────────────────────────────────────────────────

test("the player's finished match on that pool gives the mode, as host or guest", () => {
  assert.equal(matchModeOf(row, [match({})]), "stock-market");
  assert.equal(matchModeOf(row, [match({ host_id: "u2", guest_id: "u1", mode: "mulligan" })]), "mulligan");
});

test("of two matches, the one whose last move is nearest the game", () => {
  const near = match({ mode: "steal", last_move_at: later(1) });
  const far = match({ mode: "downhill", last_move_at: later(6) });
  assert.equal(matchModeOf(row, [far, near]), "steal");
});

test("a match from before modes (no mode) is Standard", () => {
  assert.equal(matchModeOf(row, [match({ mode: null })]), "standard");
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("no match fits (another pool, someone else's, or too far apart in time): null", () => {
  assert.equal(matchModeOf(row, [match({ category: "modern-day" })]), null);
  assert.equal(matchModeOf(row, [match({ host_id: "u3", guest_id: "u4" })]), null);
  assert.equal(matchModeOf(row, [match({ last_move_at: later(30) })]), null);
  assert.equal(matchModeOf(row, []), null);
});
