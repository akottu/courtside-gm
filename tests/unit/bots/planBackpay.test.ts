// The coins the AI GMs are owed for games they played before bots were paid
// like people (planBackpay, src/domain/pvp/botBackpay.ts; src/server/botBackpay.ts
// loads the games and ledger and writes what this returns). Each row lands on
// the Eastern day it was earned, under the ledger key the live rewards use, so
// nothing is paid twice, and each day is held to the daily coin cap.
// Invalid input: n/a, the games and ledger rows come from the database through
// src/server/botBackpay.ts, never from a player.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { planBackpay, type BackpayGame, type LedgerRow } from "@/domain/pvp/botBackpay";
import { COINS } from "@/domain/progression/coins";

const NO_CAP = 1_000_000;

/** A bot's saved game with its own id: a won Standard game at 1pm Eastern on 2026-11-25. */
function game(over: Partial<BackpayGame> = {}): BackpayGame {
  return {
    id: randomUUID(),
    played_at: "2026-11-25T18:00:00Z",
    mode: "cpu",
    user_won: true,
    series_result: "4-2",
    category: "all-decades",
    challenge_week: null,
    cpu_avg_rating: 85,
    user_avg_rating: 86,
    ...over,
  };
}
const of = (rows: LedgerRow[], source: string) => rows.filter((r) => r.source === source);

// ── Happy ────────────────────────────────────────────────────────────

test("a Standard sweep is paid its win and sweep coins doubled, on the game's Eastern day", () => {
  // 02:00 UTC on Nov 26 is 9pm on Nov 25 in New York.
  const g = game({ series_result: "4-0", played_at: "2026-11-26T02:00:00Z" });
  const rows = of(planBackpay([g], [], NO_CAP, []), "game");
  assert.deepEqual(rows, [
    {
      source: "game",
      ref: g.id,
      amount: (COINS.CPU_WIN + COINS.SWEEP_BONUS) * COINS.STANDARD_MULTIPLIER,
      day: "2026-11-25",
    },
  ]);
});

test("a game in another mode is paid at the single rate, and a loss its loss coins", () => {
  const win = game({ mode: "blacktop", series_result: "4-3" });
  const loss = game({ mode: "deficit", user_won: false, series_result: "4-2" });
  const rows = of(planBackpay([win, loss], [], NO_CAP, []), "game");
  assert.deepEqual(
    rows.map((r) => [r.ref, r.amount]),
    [
      [win.id, COINS.CPU_WIN + COINS.GAME7_WIN_BONUS],
      [loss.id, COINS.CPU_LOSS],
    ],
  );
});

test("a sweep stored loser-first (0-4) still pays the sweep bonus", () => {
  const g = game({ series_result: "0-4" });
  const [row] = of(planBackpay([g], [], NO_CAP, []), "game");
  assert.equal(row.amount, (COINS.CPU_WIN + COINS.SWEEP_BONUS) * COINS.STANDARD_MULTIPLIER);
});

test("a Gauntlet level is paid on every fifth straight win, counting again after a loss", () => {
  const results = [true, true, true, true, true, false, true, true, true, true, true, true];
  const games = results.map((won, i) =>
    game({ mode: "gauntlet", user_won: won, played_at: `2026-11-26T${String(10 + i).padStart(2, "0")}:00:00Z` }),
  );
  const levels = of(planBackpay(games, [], NO_CAP, []), "gauntlet_level");
  assert.deepEqual(
    levels.map((r) => [r.ref, r.amount]),
    [
      [games[4].id, COINS.GAUNTLET_LEVEL],
      [games[10].id, COINS.GAUNTLET_LEVEL],
    ],
  );
});

test("the games are taken in the order they were played, whatever order they come in", () => {
  const games = Array.from({ length: 5 }, (_, i) => game({ mode: "gauntlet", played_at: `2026-11-26T1${i}:00:00Z` }));
  const levels = of(planBackpay([...games].reverse(), [], NO_CAP, []), "gauntlet_level");
  assert.deepEqual(
    levels.map((r) => r.ref),
    [games[4].id],
  );
});

test("a Standard game on the day after another game day is paid a streak day", () => {
  const games = [game({ played_at: "2026-11-26T18:00:00Z" }), game({ played_at: "2026-11-27T18:00:00Z" })];
  const streak = of(planBackpay(games, [], NO_CAP, []), "streak");
  assert.deepEqual(streak, [{ source: "streak", ref: "2026-11-27", amount: COINS.STREAK_DAY, day: "2026-11-27" }]);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("online head-to-head games are left out: they were paid when they finished", () => {
  const games = [game({ mode: "pvp_async" }), game({ mode: "pvp_live", series_result: "4-0" })];
  assert.deepEqual(of(planBackpay(games, [], NO_CAP, []), "game"), []);
});

test("a game already in the ledger is not paid again; the others are", () => {
  const paid = game({ mode: "blacktop", user_won: false });
  const owed = game({ mode: "blacktop" });
  const ledger = [{ source: "game", ref: paid.id, amount: COINS.CPU_LOSS, day: "2026-11-25" }];
  const rows = of(planBackpay([paid, owed], ledger, NO_CAP, []), "game");
  assert.deepEqual(
    rows.map((r) => r.ref),
    [owed.id],
  );
});

test("a streak day already in the ledger is not paid again", () => {
  const games = [game({ played_at: "2026-11-26T18:00:00Z" }), game({ played_at: "2026-11-27T18:00:00Z" })];
  const ledger = [{ source: "streak", ref: "2026-11-27", amount: COINS.STREAK_DAY, day: "2026-11-27" }];
  assert.deepEqual(of(planBackpay(games, ledger, NO_CAP, []), "streak"), []);
});

test("a game day with a day off before it is no streak day", () => {
  const games = [game({ played_at: "2026-11-26T18:00:00Z" }), game({ played_at: "2026-11-28T18:00:00Z" })];
  assert.deepEqual(of(planBackpay(games, [], NO_CAP, []), "streak"), []);
});

test("a day is held to the cap, counting what it already paid but not the uncapped prizes", () => {
  const g = game({ played_at: "2026-11-28T18:00:00Z" });
  const ledger = [
    { source: "game", ref: randomUUID(), amount: 4950, day: "2026-11-28" },
    { source: "daily_place", ref: "2026-11-28", amount: 500, day: "2026-11-28" },
  ];
  const rows = planBackpay([g], ledger, 5000, ["daily_place"]);
  assert.equal(
    rows.reduce((s, r) => s + r.amount, 0),
    50,
  );
});

test("one day at its cap doesn't hold back another day's coins", () => {
  const full = game({ played_at: "2026-11-28T18:00:00Z", mode: "blacktop" });
  const open = game({ played_at: "2026-11-30T18:00:00Z", mode: "blacktop" });
  const ledger = [{ source: "game", ref: randomUUID(), amount: 5000, day: "2026-11-28" }];
  const rows = of(planBackpay([full, open], ledger, 5000, []), "game");
  assert.deepEqual(
    rows.map((r) => [r.ref, r.amount]),
    [[open.id, COINS.CPU_WIN]],
  );
});
