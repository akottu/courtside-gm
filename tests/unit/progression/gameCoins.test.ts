// Coins paid for one finished series (gameCoins), as the results screen and the server's reward step use them.
import { test } from "node:test";
import assert from "node:assert/strict";
import { COINS, gameCoins, modeCoinScale } from "@/domain/progression/coins";

const sum = (r: { breakdown: { amount: number }[] }) => r.breakdown.reduce((s, b) => s + b.amount, 0);

// ── Happy ────────────────────────────────────────────────────────────

test("a won series pays the win amount as a single Win line", () => {
  assert.deepEqual(gameCoins({ won: true, isPvp: false, seriesResult: "4-2" }), {
    total: COINS.CPU_WIN,
    breakdown: [{ label: "Win", amount: COINS.CPU_WIN }],
  });
});

test("a 4-0 win adds the sweep bonus on top of the win", () => {
  const r = gameCoins({ won: true, isPvp: false, seriesResult: "4-0" });
  assert.deepEqual(r.breakdown, [
    { label: "Win", amount: COINS.CPU_WIN },
    { label: "Sweep", amount: COINS.SWEEP_BONUS },
  ]);
  assert.equal(r.total, COINS.CPU_WIN + COINS.SWEEP_BONUS);
});

test("a 4-3 win adds the Game 7 bonus on top of the win", () => {
  const r = gameCoins({ won: true, isPvp: false, seriesResult: "4-3" });
  assert.deepEqual(r.breakdown, [
    { label: "Win", amount: COINS.CPU_WIN },
    { label: "Game 7 Hero", amount: COINS.GAME7_WIN_BONUS },
  ]);
  assert.equal(r.total, COINS.CPU_WIN + COINS.GAME7_WIN_BONUS);
});

test("a Standard game pays every line, bonuses included, times the Standard multiplier", () => {
  const r = gameCoins({ won: true, isPvp: false, seriesResult: "4-0", mode: "cpu" });
  assert.deepEqual(r.breakdown, [
    { label: "Win", amount: COINS.CPU_WIN * COINS.STANDARD_MULTIPLIER },
    { label: "Sweep", amount: COINS.SWEEP_BONUS * COINS.STANDARD_MULTIPLIER },
  ]);
  assert.equal(r.total, (COINS.CPU_WIN + COINS.SWEEP_BONUS) * COINS.STANDARD_MULTIPLIER);
});

test("a head-to-head win and a win against any CPU level pay the same coins", () => {
  const rookie = gameCoins({ won: true, isPvp: false, seriesResult: "4-1", difficulty: "rookie" });
  assert.deepEqual(gameCoins({ won: true, isPvp: true, seriesResult: "4-1" }), rookie);
  assert.deepEqual(gameCoins({ won: true, isPvp: false, seriesResult: "4-1", difficulty: "legend" }), rookie);
});

test("the total equals the sum of the breakdown for every series result, won or lost, in every mode", () => {
  for (const won of [true, false])
    for (const mode of ["cpu", "blacktop", "full-gm", "mystery", null])
      for (const seriesResult of ["4-0", "4-1", "4-2", "4-3", "0-4", "3-4"]) {
        const r = gameCoins({ won, isPvp: false, seriesResult, mode });
        assert.equal(r.total, sum(r), `${won} ${mode} ${seriesResult}`);
      }
});

test("each mode pays by how hard it is: Standard and Full GM double, Blacktop three quarters, the rest the base", () => {
  const win = (mode: string) => gameCoins({ won: true, isPvp: false, seriesResult: "4-2", mode }).total;
  const loss = (mode: string) => gameCoins({ won: false, isPvp: false, seriesResult: "2-4", mode }).total;
  assert.deepEqual(
    ["cpu", "standard", "full-gm", "blacktop", "mystery", "downhill"].map((m) => [win(m), loss(m)]),
    [
      [200, 50],
      [200, 50],
      [200, 50],
      [75, 20],
      [100, 25],
      [100, 25],
    ],
  );
  // Bonuses scale with the mode, to fives.
  assert.deepEqual(gameCoins({ won: true, isPvp: false, seriesResult: "4-0", mode: "blacktop" }).breakdown, [
    { label: "Win", amount: 75 },
    { label: "Sweep", amount: 40 },
  ]);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a lost series still pays the loss amount, as a single Loss line", () => {
  assert.deepEqual(gameCoins({ won: false, isPvp: false, seriesResult: "2-4" }), {
    total: COINS.CPU_LOSS,
    breakdown: [{ label: "Loss", amount: COINS.CPU_LOSS }],
  });
});

test("a lost Standard series pays the loss amount times the Standard multiplier", () => {
  assert.equal(
    gameCoins({ won: false, isPvp: true, seriesResult: "3-4", mode: "standard" }).total,
    COINS.CPU_LOSS * COINS.STANDARD_MULTIPLIER,
  );
});

test("a lost series earns no bonus, even when the score string reads 4-0 or 4-3", () => {
  for (const seriesResult of ["4-0", "4-3"]) {
    const r = gameCoins({ won: false, isPvp: false, seriesResult });
    assert.deepEqual(
      r.breakdown.map((b) => b.label),
      ["Loss"],
      seriesResult,
    );
    assert.equal(r.total, COINS.CPU_LOSS, seriesResult);
  }
});

// ── Invalid input ────────────────────────────────────────────────────

test("a win whose series result isn't a plain score pays the win with no bonus", () => {
  for (const seriesResult of ["", " 4-0", "4-0 ", "4–0", "4:0", "garbage"]) {
    assert.deepEqual(
      gameCoins({ won: true, isPvp: false, seriesResult }),
      { total: COINS.CPU_WIN, breakdown: [{ label: "Win", amount: COINS.CPU_WIN }] },
      JSON.stringify(seriesResult),
    );
  }
});

test("an unknown CPU level is ignored: the win pays the same as any other", () => {
  assert.deepEqual(
    gameCoins({ won: true, isPvp: false, seriesResult: "4-1", difficulty: "not-a-level" }),
    gameCoins({ won: true, isPvp: false, seriesResult: "4-1" }),
  );
});

// ── modeCoinScale ────────────────────────────────────────────────────

test("modeCoinScale: Standard (saved as cpu, or a match's standard) and Full GM double, Blacktop three quarters", () => {
  assert.deepEqual(["cpu", "standard", "full-gm", "blacktop"].map(modeCoinScale), [
    COINS.STANDARD_MULTIPLIER,
    COINS.STANDARD_MULTIPLIER,
    COINS.FULL_GM_MULTIPLIER,
    COINS.BLACKTOP_MULTIPLIER,
  ]);
});

test("modeCoinScale: every other mode, and one nobody knows, is the base", () => {
  for (const m of ["mystery", "downhill", "pvp_async", "not-a-mode"]) assert.equal(modeCoinScale(m), 1, m);
});

test("modeCoinScale: no mode (null, undefined, empty) is the base, not Standard's double", () => {
  for (const m of [null, undefined, ""]) assert.equal(modeCoinScale(m), 1, String(m));
});
