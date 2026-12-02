import { test } from "node:test";
import assert from "node:assert/strict";
import { COINS, POOL_COST, gameCoins } from "@/domain/progression/coins";
import { WINS_TO_TAKE_SERIES } from "@/domain/simulation/simulation";

const SWEEP = `${WINS_TO_TAKE_SERIES}-0`;
const GAME_SEVEN = `${WINS_TO_TAKE_SERIES}-${WINS_TO_TAKE_SERIES - 1}`;

test("a win pays the win amount and a loss still pays something", () => {
  assert.deepEqual(gameCoins({ won: true, isPvp: false, seriesResult: "4-2" }), {
    total: COINS.CPU_WIN,
    breakdown: [{ label: "Win", amount: COINS.CPU_WIN }],
  });
  const loss = gameCoins({ won: false, isPvp: false, seriesResult: "2-4" });
  assert.equal(loss.total, COINS.CPU_LOSS);
  assert.ok(loss.total > 0);
});

test("a sweep adds the sweep bonus on top of the win", () => {
  const r = gameCoins({ won: true, isPvp: false, seriesResult: SWEEP });
  assert.equal(r.total, COINS.CPU_WIN + COINS.SWEEP_BONUS);
  assert.deepEqual(
    r.breakdown.map((b) => b.label),
    ["Win", "Sweep"],
  );
});

test("winning game seven adds the Game 7 bonus", () => {
  const r = gameCoins({ won: true, isPvp: false, seriesResult: GAME_SEVEN });
  assert.equal(r.total, COINS.CPU_WIN + COINS.GAME7_WIN_BONUS);
  assert.equal(r.breakdown[1].label, "Game 7 Hero");
});

test("losing never earns a bonus, even with a sweep or seven-game score string", () => {
  for (const seriesResult of [SWEEP, GAME_SEVEN]) {
    assert.equal(gameCoins({ won: false, isPvp: false, seriesResult }).total, COINS.CPU_LOSS);
  }
});

test("coins are the same against a person or any CPU level", () => {
  const cpu = gameCoins({ won: true, isPvp: false, seriesResult: "4-1", difficulty: "rookie" });
  for (const other of [
    gameCoins({ won: true, isPvp: true, seriesResult: "4-1" }),
    gameCoins({ won: true, isPvp: false, seriesResult: "4-1", difficulty: "legend" }),
  ]) {
    assert.deepEqual(other, cpu);
  }
  assert.equal(COINS.PVP_WIN, COINS.CPU_WIN);
  assert.equal(COINS.PVP_LOSS, COINS.CPU_LOSS);
});

test("the total is always the sum of the breakdown", () => {
  for (const won of [true, false]) {
    for (const seriesResult of ["4-0", "4-1", "4-2", "4-3", "0-4", "3-4"]) {
      const r = gameCoins({ won, isPvp: false, seriesResult });
      assert.equal(
        r.total,
        r.breakdown.reduce((s, b) => s + b.amount, 0),
      );
    }
  }
});

test("pool prices rise with the tier, and the starter tier is free", () => {
  const order = ["Starter", "Rookie", "Veteran", "All-Star", "Superstar", "Legend"];
  assert.deepEqual(Object.keys(POOL_COST).sort(), [...order].sort());
  assert.equal(POOL_COST.Starter, 0);
  for (let i = 1; i < order.length; i++) assert.ok(POOL_COST[order[i]] > POOL_COST[order[i - 1]], order[i]);
});

test("every reward and price is a whole, non-negative number of coins", () => {
  for (const [k, v] of Object.entries({ ...COINS, ...POOL_COST })) {
    assert.ok(Number.isInteger(v) && v >= 0, k);
  }
});

test("bigger finishes pay more, in every ranked event", () => {
  const ladders: [string, number[]][] = [
    ["tournament", [COINS.TOURNAMENT_1ST, COINS.TOURNAMENT_2ND, COINS.TOURNAMENT_3RD, COINS.TOURNAMENT_5TH]],
    ["daily", [COINS.DAILY_1ST, COINS.DAILY_2ND, COINS.DAILY_3RD, COINS.DAILY_4TH, COINS.DAILY_5TH]],
    [
      "weekly challenge",
      [COINS.CHALLENGE_1ST, COINS.CHALLENGE_2ND, COINS.CHALLENGE_3RD, COINS.CHALLENGE_4TH, COINS.CHALLENGE_5TH],
    ],
    [
      "franchise",
      [COINS.FRANCHISE_CHAMPION, COINS.FRANCHISE_FINALIST, COINS.FRANCHISE_SEMIFINAL, COINS.FRANCHISE_QUARTERFINAL],
    ],
  ];
  for (const [name, pays] of ladders) {
    for (let i = 1; i < pays.length; i++) assert.ok(pays[i] < pays[i - 1], `${name} place ${i + 1}`);
  }
});
