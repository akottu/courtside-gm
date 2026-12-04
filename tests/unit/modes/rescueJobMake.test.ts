// Making a Rescue Job (makeRescuePuzzle, rescueIsFair, rescueBestLine;
// src/domain/modes/rescueJob.ts): from an id, the draft you take over halfway,
// the same every time; weak players and a few dollars for you, a stronger
// start for the CPU; and only drafts the best CPU can rescue and passing can't.
import assert from "node:assert/strict";
import { test } from "node:test";
import { STARTING_BUDGET } from "@/domain/types";
import {
  makeRescuePuzzle,
  rescueBestLine,
  rescueIsFair,
  rescueSeries,
  RESCUE_CPU_MONEY,
  RESCUE_PLAYERS,
  RESCUE_SIGNED,
  RESCUE_USER_MONEY,
} from "@/domain/modes/rescueJob";

const P = makeRescuePuzzle("d~2026-12-03");
const signed = (side: "userRoster" | "cpuRoster") => P.start[side].flatMap((e) => (e ? [e] : []));
const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

// ── Happy ────────────────────────────────────────────────────────────

test("the same id makes the same rescue; another id another one", () => {
  assert.deepEqual(makeRescuePuzzle("d~2026-12-03"), P);
  assert.notDeepEqual(makeRescuePuzzle("d~2026-12-04").start.pool, P.start.pool);
  assert.equal(P.daily, true);
  assert.equal(makeRescuePuzzle("x~abc12345").daily, false);
});

test("you take over with 2-3 weaker players and a few dollars; the CPU's start is stronger", () => {
  const mine = signed("userRoster");
  const theirs = signed("cpuRoster");
  for (const n of [mine.length, theirs.length]) assert.ok(n >= RESCUE_SIGNED.min && n <= RESCUE_SIGNED.max);
  assert.ok(P.start.userBudget >= RESCUE_USER_MONEY.min && P.start.userBudget <= RESCUE_USER_MONEY.max);
  assert.ok(P.start.cpuBudget >= RESCUE_CPU_MONEY.min && P.start.cpuBudget <= RESCUE_CPU_MONEY.max);
  assert.ok(avg(theirs.map((e) => e.player.rating)) > avg(mine.map((e) => e.player.rating)));
  // What the GM before you spent, and on whom, adds up to the $25 you'd have had.
  assert.equal(P.inherited.spent + P.start.userBudget, STARTING_BUDGET);
  assert.equal(
    mine.reduce((s, e) => s + e.paid, 0),
    P.inherited.spent,
  );
  assert.deepEqual(
    P.inherited.names,
    mine.map((e) => e.player.name),
  );
});

test("exactly enough players are left to fill both rosters, none already signed", () => {
  const up = [P.start.currentPlayer!, ...P.start.queue];
  const open = P.start.userRoster.filter((e) => !e).length + P.start.cpuRoster.filter((e) => !e).length;
  assert.equal(up.length, open);
  assert.equal(P.start.pool.length, RESCUE_PLAYERS);
  assert.equal(new Set(P.start.pool.map((p) => p.id)).size, RESCUE_PLAYERS);
  assert.equal(P.start.phase, "bidding");
});

test("the best CPU on your side rescues it", () => {
  assert.equal(rescueIsFair(P), true);
  assert.equal(rescueSeries(P, rescueBestLine(P)!).winner, "user");
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a draft the best CPU can't rescue isn't fair", () => {
  // The same rescue with the CPU's signings on your side: your side starts
  // with the CPU's stars, so passing on everyone would already win.
  const swapped = { ...P, start: { ...P.start, userRoster: P.start.cpuRoster, cpuRoster: P.start.userRoster } };
  assert.equal(rescueIsFair(swapped), false);
});
