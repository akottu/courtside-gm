/**
 * The AI GMs draft only in pools they own (src/domain/pvp/botModes.ts): a random
 * pool for a bot's game comes from its own pools (canPlay), as a person's does,
 * so buying pools opens more to it; a pool it's given (the Mode of the Week's)
 * is played as given.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { playBotGame } from "@/domain/pvp/botModes";
import { playBotStandardGame, playBotSurvivorRun } from "@/domain/pvp/botPlay";
import { DEFAULT_POOL } from "@/domain/types";

const BOT = "b0100000-0000-0000-0000-000000000002";
const OWNED = "all-stars";
const owns = (id: string) => id === OWNED;

// ── Happy ───────────────────────────────────────────────────────────

test("every kind of bot game drafts from the one pool the bot owns", () => {
  for (let i = 0; i < 5; i++) {
    assert.equal(playBotStandardGame(BOT, "all-star", `own-std-${i}`, "starter", owns)!.category, OWNED);
    assert.equal(
      playBotGame("blacktop", BOT, "all-star", `own-bt-${i}`, 1, "starter", undefined, owns)!.category,
      OWNED,
    );
    assert.equal(
      playBotGame("mystery", BOT, "all-star", `own-my-${i}`, 1, "starter", undefined, owns)!.category,
      OWNED,
    );
    assert.equal(
      playBotGame("gauntlet", BOT, "all-star", `own-g-${i}`, 1, undefined, undefined, owns)!.category,
      OWNED,
    );
    assert.equal(playBotSurvivorRun(BOT, "all-star", `own-srv-${i}`, owns)![0].game.category, OWNED);
  }
});

test("a pool the bot is given (the Mode of the Week's) is played even if it doesn't own it", () => {
  const g = playBotGame("blacktop", BOT, "all-star", "own-week", 1, "starter", "clutch", owns)!;
  assert.equal(g.category, "clutch");
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a bot that owns no pool big enough plays the default pool, open to everyone", () => {
  assert.equal(playBotStandardGame(BOT, "all-star", "own-none", "starter", () => false)!.category, DEFAULT_POOL);
});
