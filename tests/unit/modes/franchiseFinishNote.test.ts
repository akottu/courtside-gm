/**
 * What each GM is told when a Franchise month is finished (src/domain/modes/franchise franchiseFinishNote): the
 * champion, a team knocked out in the playoffs, and a team that missed them.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { franchiseFinishNote, type BracketSeries } from "@/domain/modes/franchise";
import { COINS } from "@/domain/progression/coins";

const series = (round: number, a: string, b: string, winner: string): BracketSeries => ({
  round,
  a,
  b,
  winner,
  result: "4-2",
  games: [],
});
// Eight teams: t1..t8. t4 beats t1 in the semis and wins the final over t2.
const BRACKET: BracketSeries[] = [
  series(1, "t1", "t8", "t1"),
  series(1, "t4", "t5", "t4"),
  series(1, "t2", "t7", "t2"),
  series(1, "t3", "t6", "t3"),
  series(2, "t1", "t4", "t4"),
  series(2, "t2", "t3", "t2"),
  series(3, "t4", "t2", "t4"),
];
const CHAMP = { id: "t4", name: "tylerb" };

test("the champion is told they won, with the champion's prize", () => {
  const n = franchiseFinishNote("2026-12", "t4", 4, 21, BRACKET, CHAMP);
  assert.equal(
    n.title,
    `You won the Monthly Franchise, December 2026: +${COINS.FRANCHISE_CHAMPION.toLocaleString("en-US")} coins`,
  );
  assert.equal(n.body, "Finished 4th of 21 in the month, then won the playoffs.");
});

test("a team knocked out is told the round, its prize, its place and who won", () => {
  const semi = franchiseFinishNote("2026-12", "t1", 1, 21, BRACKET, CHAMP);
  assert.equal(
    semi.title,
    `Monthly Franchise, December 2026: lost in the Semifinals, +${COINS.FRANCHISE_SEMIFINAL.toLocaleString("en-US")} coins`,
  );
  assert.equal(semi.body, "Finished 1st of 21 in the month · tylerb won the title.");
  const final = franchiseFinishNote("2026-12", "t2", 2, 21, BRACKET, CHAMP);
  assert.match(final.title, /lost in the Final, \+25,000 coins$/);
  const quarter = franchiseFinishNote("2026-12", "t8", 8, 21, BRACKET, CHAMP);
  assert.match(quarter.title, /lost in the Quarterfinals, \+/);
});

test("a team outside the top 8 is told its place and that it missed the playoffs, with no coins", () => {
  const n = franchiseFinishNote("2026-12", "t12", 12, 21, BRACKET, CHAMP);
  assert.equal(n.title, "Monthly Franchise, December 2026: 12th of 21");
  assert.equal(n.body, "Missed the playoffs (the top 8 play) · tylerb won the title.");
});

test("with no bracket and no champion (a month too small to play off), it still reads", () => {
  const n = franchiseFinishNote("2026-11", "solo", 1, 1, [], null);
  assert.equal(n.title, "Monthly Franchise, November 2026: 1st of 1");
  assert.equal(n.body, "Too few teams for playoffs this month.");
});
