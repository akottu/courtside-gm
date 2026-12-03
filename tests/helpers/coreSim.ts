/**
 * Starting-state builders for the simulation and mode-rule unit tests
 * (tests/unit/simulation, tests/unit/modes): natural fives, X-Factor game
 * contexts and Franchise playoff brackets. Builds on tests/helpers/draft.ts.
 */
import type { BracketSeries } from "@/domain/modes/franchise";
import type { xfactorGame } from "@/domain/modes/xfactor";
import type { Roster } from "@/domain/types";
import { madeUpPlayer, rosterOf } from "./draft";

export const FIVE_POSITIONS = ["PG", "SG", "SF", "PF", "C"];

/**
 * A five of made-up players (fresh ids, a franchise each, so no chemistry),
 * each in his natural slot. One rating repeats for all five.
 */
export function naturalFive(...ratings: number[]): Roster {
  const rs = ratings.length === 1 ? Array(5).fill(ratings[0]) : ratings;
  return rosterOf(rs.map((r, i) => madeUpPlayer(r, [FIVE_POSITIONS[i]])));
}

/** A thirteen of made-up players all rated `rating`, starters in their natural slots. */
export function gmThirteen(rating: number): Roster {
  return rosterOf(Array.from({ length: 13 }, (_, i) => madeUpPlayer(rating, [FIVE_POSITIONS[i % 5]])));
}

export type XfContext = Parameters<typeof xfactorGame>[2];

/** Game 1 of a series, nothing played yet, $25 budgets fully spent, nobody out of position. */
export function xfContext(over: Partial<XfContext> = {}): XfContext {
  return {
    game: 1,
    history: [],
    coldCarry: new Set(),
    budget: 25,
    moneyLeft: { user: 0, cpu: 0 },
    outOfPosition: () => false,
    ...over,
  };
}

/**
 * A finished eight-team bracket (three rounds): "t1" beats everyone and is
 * champion, "t2" loses the final, "t3" and "t4" lose the semifinals, "t5".."t8"
 * lose the quarterfinals.
 */
export function eightTeamBracket(): BracketSeries[] {
  const s = (round: number, a: string, b: string): BracketSeries => ({ round, a, b, winner: a, result: "4-2" });
  return [
    s(1, "t1", "t8"),
    s(1, "t4", "t5"),
    s(1, "t2", "t7"),
    s(1, "t3", "t6"),
    s(2, "t1", "t4"),
    s(2, "t2", "t3"),
    s(3, "t1", "t2"),
  ];
}
