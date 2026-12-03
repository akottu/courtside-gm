/**
 * Action: a saved games row becomes one line on /admin/activity
 * (toActivityGame, called by src/server/adminActivity.ts): who played, the
 * opponent, the score from the GM's side, ratings (the final team scores when
 * saved, else the averages) and the weekly flag.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { toActivityGame } from "@/domain/site/activityFeed";
import { savedGameRow } from "../../helpers/site";

const ANN = { name: "Ann", avatar: "pic.png|gold" };

// ── Happy path ────────────────────────────────────────────────────────────────

test("a saved game shows its player, mode, pool, time and result", () => {
  const g = toActivityGame(
    savedGameRow({ id: "g1", user_id: "u1", played_at: "2026-12-01T15:00:00Z", category: "all-decades" }),
    ANN,
    "person",
  );
  assert.deepEqual(
    { id: g.id, at: g.at, userId: g.userId, name: g.name, avatar: g.avatar, who: g.who, mode: g.mode, pool: g.pool },
    {
      id: "g1",
      at: "2026-12-01T15:00:00Z",
      userId: "u1",
      name: "Ann",
      avatar: "pic.png|gold",
      who: "person",
      mode: "cpu",
      pool: "all-decades",
    },
  );
});

test("a won series reads winner-first from the GM's side, however it was stored", () => {
  assert.equal(toActivityGame(savedGameRow({ series_result: "4-2", user_won: true }), ANN, "person").score, "4-2");
  assert.equal(toActivityGame(savedGameRow({ series_result: "2-4", user_won: true }), ANN, "person").score, "4-2");
});

test("a lost series puts the GM's wins first", () => {
  assert.equal(toActivityGame(savedGameRow({ series_result: "4-1", user_won: false }), ANN, "person").score, "1-4");
  assert.equal(toActivityGame(savedGameRow({ series_result: "0-1", user_won: false }), ANN, "person").score, "0-1");
});

test("team ratings are rounded to one decimal, from text or number", () => {
  const g = toActivityGame(savedGameRow({ user_avg_rating: "88.44", cpu_avg_rating: 90.06 }), ANN, "admin");
  assert.deepEqual([g.teamRating, g.oppRating], [88.4, 90.1]);
});

test("the team ratings shown are the final team scores (chemistry in) when the game saved them", () => {
  const row = savedGameRow({
    user_avg_rating: 85,
    cpu_avg_rating: 84,
    user_final_rating: "86.84",
    cpu_final_rating: 84.5,
  });
  const g = toActivityGame(row, ANN, "ai");
  assert.deepEqual([g.teamRating, g.oppRating], [86.8, 84.5]);
});

test("the opponent is another GM's name when one was saved", () => {
  const row = savedGameRow({ mode: "pvp_async", opponent_name: "kajusk", cpu_tier: null });
  assert.equal(toActivityGame(row, ANN, "person").opponent, "kajusk");
});

test("the opponent is the CPU level's display name for a rated CPU game", () => {
  assert.equal(toActivityGame(savedGameRow({ cpu_tier: "superstar" }), ANN, "person").opponent, "CPU (All-NBA)");
  assert.equal(toActivityGame(savedGameRow({ cpu_tier: "legend" }), ANN, "person").opponent, "CPU (Legend)");
});

test("the opponent is plain 'CPU' for an alternative mode with no level", () => {
  assert.equal(toActivityGame(savedGameRow({ mode: "gauntlet", cpu_tier: null }), ANN, "person").opponent, "CPU");
});

test("a weekly challenge game is flagged weekly and carries its rating change", () => {
  const g = toActivityGame(savedGameRow({ challenge_week: "2026-W48", rating_change: -12 }), ANN, "ai");
  assert.equal(g.weekly, true);
  assert.equal(g.ratingChange, -12);
  assert.equal(toActivityGame(savedGameRow({ challenge_week: null }), ANN, "ai").weekly, false);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("a head-to-head game with no saved opponent name shows 'Another GM', not the CPU", () => {
  const row = savedGameRow({ mode: "pvp_live", opponent_name: null, cpu_tier: "legend" });
  assert.equal(toActivityGame(row, ANN, "person").opponent, "Another GM");
});

test("a player with no profile is shown as 'Unknown GM' with no avatar", () => {
  const g = toActivityGame(savedGameRow(), undefined, "person");
  assert.deepEqual([g.name, g.avatar], ["Unknown GM", null]);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("a CPU level with no display name is shown by its id", () => {
  assert.equal(
    toActivityGame(savedGameRow({ cpu_tier: "mystery-tier" }), ANN, "person").opponent,
    "CPU (mystery-tier)",
  );
});

test("a game saved before final scores were stored (null) shows its average ratings", () => {
  const row = savedGameRow({
    user_avg_rating: 85,
    cpu_avg_rating: 84,
    user_final_rating: null,
    cpu_final_rating: null,
  });
  const g = toActivityGame(row, ANN, "ai");
  assert.deepEqual([g.teamRating, g.oppRating], [85, 84]);
});

test("a series result that isn't two numbers is shown as stored", () => {
  // games_series_result_format stops this in the database; the page still mustn't break.
  assert.equal(toActivityGame(savedGameRow({ series_result: "forfeit" }), ANN, "person").score, "forfeit");
});
