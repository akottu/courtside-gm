// The chance the "cpu" side wins a finished draft, under the mode's own scoring
// and luck: cpuWinChance (src/domain/cpu/cpuBrain.ts). It scores every look-ahead
// the CPU makes and every CPU-arena game.
// Invalid input: n/a; the rosters and rules come from the draft engine, never a player.
import assert from "node:assert/strict";
import { test } from "node:test";
import { cpuWinChance } from "@/domain/cpu/cpuBrain";
import type { DraftState } from "@/domain/draft/draft";
import type { Player } from "@/domain/types";
import { blacktopTeam, finishedDraft, gmTeam, madeUpPlayer, namedRoster, NO_CHEM, rosterOf } from "../../helpers/draft";

const five = (rating: number) => rosterOf(["PG", "SG", "SF", "PF", "C"].map((pos) => madeUpPlayer(rating, [pos])));
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;

// ── Happy ───────────────────────────────────────────────────────────

test("the stronger five is favored, and swapping the rosters gives exactly the other side's chance", () => {
  const strong = five(90);
  const weak = five(82);
  const p = cpuWinChance(finishedDraft(weak, strong));
  assert.ok(p > 0.6 && p < 1, `CPU with the 90s: ${p}`);
  assert.ok(near(cpuWinChance(finishedDraft(strong, weak)), 1 - p));
});

test("chemistry counts: five teammates beat five strangers of the same ratings", () => {
  const team = "Same Franchise";
  const mates = rosterOf(["PG", "SG", "SF", "PF", "C"].map((pos) => madeUpPlayer(85, [pos], team)));
  assert.ok(cpuWinChance(finishedDraft(five(85), mates)) > 0.5);
});

test("Blacktop is scored as threes on its own rules, not as a five-man lineup", () => {
  const s = finishedDraft(blacktopTeam(80), blacktopTeam(86), { rules: "blacktop" });
  const p = cpuWinChance(s);
  assert.ok(p > 0.5, `the 86s: ${p}`);
  // The same two threes read as a standard lineup (a big at small forward) score differently.
  assert.notEqual(p, cpuWinChance({ ...s, rules: undefined }));
});

test("Luxury Tax counts the tax: equal fives, the user's cost $45, the CPU's $25, so the CPU is the favorite", () => {
  const players = ["PG", "SG", "SF", "PF", "C"].map((pos) => madeUpPlayer(85, [pos]));
  const d: DraftState = { ...finishedDraft(rosterOf(players, 9), rosterOf(players, 5)), luxuryTax: true };
  assert.ok(cpuWinChance(d) > 0.9, `${cpuWinChance(d)}`);
  assert.ok(near(cpuWinChance({ ...d, luxuryTax: undefined }), 0.5));
});

test("Full GM counts facilities: equal rosters, the CPU's $40 left over makes it the favorite", () => {
  const s = finishedDraft(gmTeam(85), gmTeam(85), { rules: "full-gm", budgets: { user: 0, cpu: 40 } });
  assert.ok(cpuWinChance(s) > 0.5);
});

test("Package Deal scores the best five of each side's six real players, not the pairs' average ratings", () => {
  // Every pair stands in at 80. The CPU's pairs are a 92 and a 68; the user's two 80s.
  // As five, the CPU cuts a 68 and plays three 92s: the clear favorite.
  const pair = (id: number, a: Player, b: Player): [number, [Player, Player]] => [id, [a, b]];
  const positions = [
    ["PG", "SG"],
    ["SF", "PF"],
    ["C", "PG"],
  ];
  const cpuPairs = positions.map(([a, b], i) => pair(900_100 + i, madeUpPlayer(92, [a]), madeUpPlayer(68, [b])));
  const userPairs = positions.map(([a, b], i) => pair(900_200 + i, madeUpPlayer(80, [a]), madeUpPlayer(80, [b])));
  const standIn = ([id, [a, b]]: [number, [Player, Player]]): Player => ({
    ...a,
    id,
    rating: 80,
    positions: [...a.positions, ...b.positions],
  });
  const s: DraftState = {
    ...finishedDraft(rosterOf(userPairs.map(standIn)), rosterOf(cpuPairs.map(standIn)), { rules: "package" }),
    packages: Object.fromEntries([...cpuPairs, ...userPairs]),
  };
  assert.ok(cpuWinChance(s) > 0.6, `${cpuWinChance(s)}`);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("identical rosters are an even 50%, in the standard game and in Full GM with equal money", () => {
  const roster = namedRoster(...NO_CHEM);
  assert.equal(cpuWinChance(finishedDraft(roster, roster)), 0.5);
  const gm = gmTeam(85);
  assert.equal(cpuWinChance(finishedDraft(gm, gm, { rules: "full-gm", budgets: { user: 12, cpu: 12 } })), 0.5);
});
