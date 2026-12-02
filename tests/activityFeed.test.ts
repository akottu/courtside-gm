import assert from "node:assert/strict";
import { test } from "node:test";
import { dailyTheme } from "@/domain/progression/dailyThemes";
import {
  audienceShows,
  isDailyDraft,
  isModeFilter,
  modesFor,
  opponentOf,
  SAVED_MODE_NAMES,
  scoreFor,
  toActivityGame,
} from "@/domain/site/activityFeed";

test("scores read from the GM's side", () => {
  assert.equal(scoreFor("4-2", true), "4-2");
  assert.equal(scoreFor("4-2", false), "2-4");
  assert.equal(scoreFor("2-4", true), "4-2");
  assert.equal(scoreFor("0-1", false), "0-1");
});

test("mode filters", () => {
  assert.equal(modesFor("all"), null);
  assert.deepEqual(modesFor("vs-cpu"), ["cpu"]);
  assert.deepEqual(modesFor("h2h"), ["pvp_async", "pvp_live"]);
  const alt = modesFor("alt")!;
  assert.ok(alt.includes("gauntlet") && !alt.includes("cpu") && !alt.includes("pvp_live"));
  assert.equal(alt.length + 3, Object.keys(SAVED_MODE_NAMES).length);
  assert.deepEqual(modesFor("mystery"), ["mystery"]);
  assert.ok(isModeFilter("downhill") && !isModeFilter("nope"));
});

test("opponents: another GM, a CPU level, or the CPU", () => {
  assert.equal(opponentOf({ mode: "pvp_async", opponent_name: "kajusk", cpu_tier: null }), "kajusk");
  assert.equal(opponentOf({ mode: "cpu", opponent_name: null, cpu_tier: "superstar" }), "CPU (All-NBA)");
  assert.equal(opponentOf({ mode: "gauntlet", opponent_name: null, cpu_tier: null }), "CPU");
});

test("rows and audiences", () => {
  const g = toActivityGame(
    {
      id: "g1",
      played_at: "2026-12-01T15:00:00Z",
      user_id: "u1",
      mode: "cpu",
      category: "all-decades",
      opponent_name: null,
      cpu_tier: "legend",
      series_result: "4-1",
      user_won: false,
      user_avg_rating: "88.44",
      cpu_avg_rating: 90,
      rating_change: -12,
      challenge_week: null,
    },
    { name: "Ann", avatar: null },
    "admin",
  );
  assert.equal(g.score, "1-4");
  assert.equal(g.teamRating, 88.4);
  assert.equal(g.opponent, "CPU (Legend)");
  assert.ok(audienceShows("people", "admin") && audienceShows("people", "person") && !audienceShows("people", "ai"));
  assert.ok(audienceShows("ai", "ai") && !audienceShows("ai", "person") && audienceShows("all", "ai"));
});

test("the feed shows the final team scores (chemistry in) when the game saved them", () => {
  const base = {
    id: "g2",
    played_at: "2026-12-01T15:00:00Z",
    user_id: "u1",
    mode: "pvp_async",
    category: "all-decades",
    opponent_name: "kajusk",
    cpu_tier: null,
    series_result: "4-2",
    user_won: true,
    user_avg_rating: 85,
    cpu_avg_rating: 84,
    rating_change: 31,
    challenge_week: null,
  };
  const g = toActivityGame({ ...base, user_final_rating: "86.84", cpu_final_rating: 84.5 }, undefined, "ai");
  assert.equal(g.teamRating, 86.8);
  assert.equal(g.oppRating, 84.5);
  assert.equal(g.ratingChange, 31);
  // Older games saved only the averages.
  assert.equal(toActivityGame(base, undefined, "ai").teamRating, 85);
});

test("a Standard game on that day's Daily Draft pool is the Daily Draft", () => {
  const at = "2026-12-02T15:00:00Z";
  const pool = dailyTheme(new Date(at)).theme.id;
  const game = { mode: "cpu", category: pool, played_at: at, challenge_week: null };
  assert.equal(isDailyDraft(game), true);
  assert.equal(isDailyDraft({ ...game, mode: "gauntlet" }), false);
  assert.equal(isDailyDraft({ ...game, challenge_week: "2026-11-30" }), false);
  // The next day the pool is someone else's Standard game.
  assert.notEqual(dailyTheme(new Date("2026-12-03T15:00:00Z")).theme.id, pool);
  assert.equal(isDailyDraft({ ...game, played_at: "2026-12-03T15:00:00Z" }), false);
});
