// The row a finished standard game saves to public.games: buildGameRecord
// (src/domain/gameRecord.ts), used by the CPU game and the bots' games.
// Invalid input: n/a, the rosters, history and series come from the engine.
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildGameRecord } from "@/domain/gameRecord";
import type { SeriesResult } from "@/domain/simulation/simulation";
import type { Roster } from "@/domain/types";
import { madeUpPlayer, rosterOf } from "../../helpers/draft";

const five = (rating: number, team?: string): Roster =>
  rosterOf(
    ["PG", "SG", "SF", "PF", "C"].map((pos) => madeUpPlayer(rating, [pos], team)),
    4,
  );
const series = (userWins: number, cpuWins: number): SeriesResult => ({
  games: [
    { game: 1, userScore: 101, cpuScore: 99, userWin: true, userHomeCourt: true },
    { game: 2, userScore: 90, cpuScore: 95, userWin: false, userHomeCourt: true },
  ],
  userWins,
  cpuWins,
  winner: userWins > cpuWins ? "user" : "cpu",
});
const params = (over: Partial<Parameters<typeof buildGameRecord>[0]> = {}) => ({
  userId: "user-1",
  category: "modern-day",
  userRoster: five(84),
  cpuRoster: five(80),
  history: [],
  series: series(4, 2),
  recapText: "A recap.",
  recapSource: "template" as const,
  ...over,
});

// ── Happy ───────────────────────────────────────────────────────────

test("a won game saves who played, both rosters, the ratings, the result and the recap", () => {
  const given = params();
  const row = buildGameRecord(given);
  assert.deepEqual(
    {
      user: row.user_id,
      category: row.category,
      result: row.series_result,
      won: row.user_won,
      recap: row.recap_text,
      source: row.recap_source,
      avg: [row.user_avg_rating, row.cpu_avg_rating],
      final: [row.user_final_rating, row.cpu_final_rating],
    },
    {
      user: "user-1",
      category: "modern-day",
      result: "4-2",
      won: true,
      recap: "A recap.",
      source: "template",
      avg: [84, 80],
      final: [84, 80],
    },
  );
  const ids = (r: Roster) => r.map((e) => e!.player.id);
  assert.deepEqual(
    row.user_roster.map((x) => x.player_id),
    ids(given.userRoster),
  );
  assert.deepEqual(
    row.cpu_roster.map((x) => x.player_id),
    ids(given.cpuRoster),
  );
  assert.equal(row.series_log.length, 2);
  assert.equal("challenge_week" in row, false, "a normal game leaves the challenge column off");
});

test("the final ratings include chemistry: five teammates save a higher final rating than their average", () => {
  const row = buildGameRecord(params({ userRoster: five(84, "One Team") }));
  assert.equal(row.user_avg_rating, 84);
  assert.ok(row.user_final_rating! > 84, `${row.user_final_rating}`);
});

test("a weekly challenge run saves its week", () => {
  assert.equal(buildGameRecord(params({ challengeWeek: "2026-W45" })).challenge_week, "2026-W45");
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a lost series is saved winner-first ('4-1') and as a loss", () => {
  const row = buildGameRecord(params({ series: series(1, 4) }));
  assert.deepEqual([row.series_result, row.user_won], ["4-1", false]);
});

test("no recap text saves no recap and no recap source", () => {
  const row = buildGameRecord(params({ recapText: "" }));
  assert.deepEqual([row.recap_text, row.recap_source], [null, null]);
});

test("ratings are rounded to two decimals, as the numeric(5,2) column stores them", () => {
  // The user's center plays PG (-12): (69 + 83 + 86 + 79 + 88) / 5 = 81. The CPU has one
  // player rated 80.333 and four empty slots: 16.0666… saves as 16.07.
  const roster: Roster = rosterOf([
    madeUpPlayer(81, ["C"]),
    madeUpPlayer(83, ["SG"]),
    madeUpPlayer(86, ["SF"]),
    madeUpPlayer(79, ["PF"]),
    madeUpPlayer(88, ["C"]),
  ]);
  const row = buildGameRecord(
    params({ userRoster: roster, cpuRoster: rosterOf([madeUpPlayer(80.333, ["PG"]), null, null, null, null]) }),
  );
  assert.equal(row.user_avg_rating, 81);
  assert.equal(row.cpu_avg_rating, 16.07);
});
