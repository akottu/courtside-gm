// A bot's own Daily Draft or Weekly Challenge (src/server/botGames.ts playBotBoardGame): the draft a person gets
// (the day's pool; or the week's seeded draw of 80+ players against the week's CPU), played out by the bot and
// saved like a person's game, win or lose.
import assert from "node:assert/strict";
import { test } from "node:test";
import { playBotBoardGame } from "@/server/botGames";
import { dailyTheme } from "@/domain/progression/dailyThemes";
import { getPool } from "@/domain/players/pools";
import { STARTING_BUDGET } from "@/domain/types";

const BOT = "b0100000-0000-0000-0000-000000000004";
const WEEK = { kind: "weekly" as const, week: "2027-W01", category: "modern-day" };
type Slot = { player_id: number; bid_amount: number };
const slots = (g: { user_roster: unknown }) => g.user_roster as Slot[];

// ── Happy ───────────────────────────────────────────────────────────

test("a Weekly Challenge game is the week's draw of 80+ players, saved as a Standard game with its week", () => {
  const game = playBotBoardGame(BOT, "all-star", "board-w-1", WEEK)!;
  assert.equal(game.mode, "cpu");
  assert.equal(game.challenge_week, WEEK.week);
  assert.equal(game.category, WEEK.category);
  assert.equal(slots(game).length, 5);
  const rating = new Map(getPool(WEEK.category).map((p) => [p.id, p.rating]));
  for (const s of slots(game)) assert.ok(rating.get(s.player_id)! >= 80, `player ${s.player_id}`);
  assert.ok(slots(game).reduce((n, s) => n + s.bid_amount, 0) <= STARTING_BUDGET);
});

test("a Daily Draft game is drafted from the day's pool and saved with no week", () => {
  const daily = dailyTheme();
  const game = playBotBoardGame(BOT, "all-star", "board-d-1", { kind: "daily" });
  if (daily.pool.length < 10) return assert.equal(game, null);
  assert.equal(game!.category, daily.theme.id);
  assert.equal("challenge_week" in game!, false);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("two bots get the same week's draw but play it their own way", () => {
  const a = playBotBoardGame(BOT, "rookie", "board-w-a", WEEK)!;
  const b = playBotBoardGame(BOT, "legend", "board-w-b", WEEK)!;
  assert.equal(a.category, b.category);
  assert.notDeepEqual(slots(a), slots(b));
});
