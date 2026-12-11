// Finishing a head-to-head match (finishWrites, src/domain/pvp/pvpEngine.ts):
// both players' saved game rows and their rating changes.
import assert from "node:assert/strict";
import { test } from "node:test";
import { finishWrites, MatchRuleError } from "@/domain/pvp/pvpEngine";
import { flipSeries, type MatchRow } from "@/domain/pvp/pvp";
import { activeMatch, aggressive, playMatch, thrifty } from "../../helpers/pvp";
import { deficitMatch } from "../../helpers/corePvp";

const finished = (seed: string): MatchRow => playMatch(activeMatch(seed, "2010s-stars"), aggressive, thrifty);

test("each player gets a row from their own side: opposite results, same score, the other named as opponent", () => {
  const m = finished("finish-rows");

  const w = finishWrites(m, m.state!, m.series!, { host: 1000, guest: 1000 });

  const [hostRow, guestRow] = w.games;
  assert.equal(hostRow.user_id, m.host_id);
  assert.equal(guestRow.user_id, m.guest_id);
  assert.equal(hostRow.user_won, m.series!.winner === "user");
  assert.equal(guestRow.user_won, !hostRow.user_won);
  assert.equal(hostRow.series_result, guestRow.series_result);
  assert.deepEqual([hostRow.mode, guestRow.mode], ["pvp_async", "pvp_async"]);
  assert.deepEqual(
    [hostRow.match_mode, guestRow.match_mode],
    ["standard", "standard"],
    "a match from before modes is Standard",
  );
  assert.deepEqual([hostRow.opponent_name, guestRow.opponent_name], ["Sam", "Anish"]);
  assert.deepEqual(
    guestRow.user_roster.map((r) => r.player_id),
    hostRow.cpu_roster.map((r) => r.player_id),
    "the guest's team is the host's opponent",
  );
  assert.equal(hostRow.user_avg_rating, guestRow.cpu_avg_rating);
});

test("both rows remember the mode the match was played in", () => {
  const m = finished("finish-mode");
  const w = finishWrites({ ...m, mode: "blacktop" }, m.state!, m.series!, { host: 1000, guest: 1000 });
  assert.deepEqual(
    w.games.map((g) => g.match_mode),
    ["blacktop", "blacktop"],
  );
});

test("the recaps name the opponent, never 'the CPU'", () => {
  const m = finished("finish-recap");

  const w = finishWrites(m, m.state!, m.series!, { host: 1000, guest: 1000 });

  for (const row of w.games) {
    assert.ok(row.recap_text && row.recap_text.length > 0);
    assert.doesNotMatch(row.recap_text, /CPU/);
  }
});

test("between two settled players of equal rating, the winner gains 32 and the loser drops 32", () => {
  const m = finished("finish-even");

  const w = finishWrites(m, m.state!, m.series!, { host: 1000, guest: 1000 });

  const hostWon = m.series!.winner === "user";
  assert.equal(w.hostRatingChange, hostWon ? 32 : -32);
  assert.equal(w.guestRatingChange, -w.hostRatingChange);
});

test("a 200-point favourite gains 26 for a win and drops 38 for a loss (rating scale 1200, K 64)", () => {
  const m = finished("finish-favourite");
  const hostWins = m.series!.winner === "user" ? m.series! : flipSeries(m.series!);
  const guestWins = flipSeries(hostWins);

  const won = finishWrites(m, m.state!, hostWins, { host: 1200, guest: 1000 });
  const lost = finishWrites(m, m.state!, guestWins, { host: 1200, guest: 1000 });

  // expectedScore(200) = 1 / (1 + 10^(-200/1200)) ≈ 0.596.
  assert.deepEqual([won.hostRatingChange, won.guestRatingChange], [26, -26]);
  assert.deepEqual([lost.hostRatingChange, lost.guestRatingChange], [-38, 38]);
});

test("a player still in their first 20 games in the mode moves twice as far", () => {
  const m = finished("finish-provisional");

  const w = finishWrites(m, m.state!, m.series!, { host: 1000, guest: 1000, hostGames: 3, guestGames: 20 });

  assert.equal(Math.abs(w.hostRatingChange), 64);
  assert.equal(Math.abs(w.guestRatingChange), 32);
});

test("a match with no guest can't be finished", () => {
  const m = finished("finish-no-guest");

  assert.throws(
    () => finishWrites({ ...m, guest_id: null }, m.state!, m.series!, { host: 1000, guest: 1000 }),
    MatchRuleError,
  );
});

// Deficit: the short side counts DEFICIT_ELO_PER_DOLLAR (20) weaker per dollar, so at equal
// ratings a guest $5 short is expected to win 1 / (1 + 10^(100/1200)) ≈ 0.452.
const deficitFinished = (seed: string): MatchRow => playMatch(deficitMatch(seed, 25, 20), aggressive, thrifty);

test("Deficit: the short guest who wins gains 35 and the host drops 35 (not 32), at equal settled ratings", () => {
  const m = deficitFinished("finish-deficit-upset");
  const guestWins = m.series!.winner === "cpu" ? m.series! : flipSeries(m.series!);

  const w = finishWrites(m, m.state!, guestWins, { host: 1000, guest: 1000 });

  assert.deepEqual([w.hostRatingChange, w.guestRatingChange], [-35, 35]);
});

test("Deficit: the full-budget host who wins gains only 29, and the short guest drops only 29", () => {
  const m = deficitFinished("finish-deficit-favourite");
  const hostWins = m.series!.winner === "user" ? m.series! : flipSeries(m.series!);

  const w = finishWrites(m, m.state!, hostWins, { host: 1000, guest: 1000 });

  assert.deepEqual([w.hostRatingChange, w.guestRatingChange], [29, -29]);
});
