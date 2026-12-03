// Whether a bot's planned moment for something has come this window (botDue,
// src/domain/pvp/bots.ts; the bot tick acts once it's true). Windows are counted
// in UTC; run under TZ=UTC, America/Los_Angeles, Asia/Kolkata.
// Invalid input: n/a, called only by server/botTick.ts with its own bots, chances and clock.
import assert from "node:assert/strict";
import { test } from "node:test";
import { BOT_WINDOW_MS, BOTS, botDue, botPlan } from "@/domain/pvp/bots";

const START = Date.parse("2026-11-15T00:00:00Z");
const bot = BOTS[6];
/** The planned moment for `what` in window `w` (chance 1, so there always is one). */
const planned = (what: string, w: number) => botPlan(bot, what, 1, 0.9, START + w * BOT_WINDOW_MS)!;

// ── Happy ───────────────────────────────────────────────────────────

test("a bot is due at its planned moment and for the rest of the window", () => {
  const at = planned("open", 4);

  assert.equal(botDue(bot, "open", 1, 0.9, at), true);
  assert.equal(botDue(bot, "open", 1, 0.9, START + 5 * BOT_WINDOW_MS - 1), true);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a bot isn't due a millisecond before its planned moment", () => {
  const at = planned("open", 4);

  assert.equal(botDue(bot, "open", 1, 0.9, at - 1), false);
});

test("a bot sitting the window out (chance 0) is never due, even at the window's last moment", () => {
  assert.equal(botDue(bot, "open", 0, 0.9, START + 5 * BOT_WINDOW_MS - 1), false);
});

test("due at the end of one window, a bot isn't due at the next window's first moment: it has a new, later plan", () => {
  const nextStart = START + 5 * BOT_WINDOW_MS;
  assert.ok(planned("open", 5) > nextStart, "fixture: window 5's plan isn't at its first moment");

  assert.equal(botDue(bot, "open", 1, 0.9, nextStart - 1), true);
  assert.equal(botDue(bot, "open", 1, 0.9, nextStart), false);
});
