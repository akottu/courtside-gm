import assert from "node:assert/strict";
import { test } from "node:test";
import { planBackpay, weekOf, type BackpayGame } from "@/domain/pvp/botBackpay";
import { COINS } from "@/domain/progression/coins";

const game = (id: string, at: string, mode: string, won: boolean, sr = "4-2"): BackpayGame => ({
  id,
  played_at: at,
  mode,
  user_won: won,
  series_result: sr,
  category: "all-decades",
  challenge_week: null,
  cpu_avg_rating: 85,
  user_avg_rating: 86,
});

test("week ids match the missions' Monday-based weeks", () => {
  assert.equal(weekOf("2026-12-02"), "2026-W11-30");
  assert.equal(weekOf("2026-11-30"), "2026-W11-30");
  assert.equal(weekOf("2026-11-29"), "2026-W11-23");
});

test("game coins: Standard double, online games skipped, nothing paid twice", () => {
  const games = [
    game("a", "2026-11-25T18:00:00Z", "cpu", true, "4-0"),
    game("b", "2026-11-25T18:10:00Z", "blacktop", false, "2-4"),
    game("c", "2026-11-25T18:20:00Z", "pvp_async", true),
  ];
  const owed = planBackpay(games, [{ source: "game", ref: "b", amount: 25, day: "2026-11-25" }], 5000, []);
  const coins = owed.filter((r) => r.source === "game");
  assert.deepEqual(
    coins.map((r) => [r.ref, r.amount, r.day]),
    [["a", (COINS.CPU_WIN + COINS.SWEEP_BONUS) * COINS.STANDARD_MULTIPLIER, "2026-11-25"]],
  );
});

test("Gauntlet levels every fifth straight win; streak days; the daily cap", () => {
  const g = Array.from({ length: 6 }, (_, i) => game(`g${i}`, `2026-11-26T1${i}:00:00Z`, "gauntlet", i !== 5));
  const levels = planBackpay(g, [], 100_000, []).filter((r) => r.source === "gauntlet_level");
  assert.deepEqual(
    levels.map((r) => r.ref),
    ["g4"],
  );
  const twoDays = [game("x", "2026-11-26T18:00:00Z", "cpu", true), game("y", "2026-11-27T18:00:00Z", "cpu", true)];
  const streak = planBackpay(twoDays, [], 100_000, []).filter((r) => r.source === "streak");
  assert.deepEqual(
    streak.map((r) => r.ref),
    ["2026-11-27"],
  );
  // Held to each day's cap, counting what the day already paid (prizes aside).
  const capped = planBackpay(
    [game("z", "2026-11-28T18:00:00Z", "cpu", true)],
    [
      { source: "game", ref: "old", amount: 4950, day: "2026-11-28" },
      { source: "daily_place", ref: "2026-11-28", amount: 500, day: "2026-11-28" },
    ],
    5000,
    ["daily_place"],
  );
  assert.equal(
    capped.reduce((s, r) => s + r.amount, 0),
    50,
  );
});
