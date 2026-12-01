import assert from "node:assert/strict";
import { test } from "node:test";
import {
  audienceShows,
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
