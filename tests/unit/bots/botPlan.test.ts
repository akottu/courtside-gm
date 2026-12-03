// When in its window a bot means to do something (botPlan, src/domain/pvp/bots.ts):
// a moment in the first `within` of the window, or null when it sits this one out
// (with probability 1 - `chance`). Windows are counted in UTC; run under
// TZ=UTC, America/Los_Angeles, Asia/Kolkata.
// Invalid input: n/a, called only by server/botTick.ts with its own bots, chances and clock.
import assert from "node:assert/strict";
import { test } from "node:test";
import { BOT_WINDOW_MS, BOTS, botPlan, botWindow } from "@/domain/pvp/bots";

const START = Date.parse("2026-11-15T00:00:00Z");
const bot = BOTS[3];

// ── Happy ───────────────────────────────────────────────────────────

test("with chance 1 a bot always plans, inside the first 90% of the window", () => {
  for (let w = 0; w < 300; w++) {
    const now = START + w * BOT_WINDOW_MS + 60_000;
    const { start } = botWindow(now);

    const at = botPlan(bot, "open", 1, 0.9, now);

    assert.ok(at !== null && at >= start && at < start + 0.9 * BOT_WINDOW_MS, `window ${w}: ${at}`);
  }
});

test("the plan is the same from any moment in the window (every server agrees)", () => {
  const start = START + 11 * BOT_WINDOW_MS;

  assert.equal(botPlan(bot, "shop", 1, 0.9, start), botPlan(bot, "shop", 1, 0.9, start + BOT_WINDOW_MS - 1));
});

test("with `within` 0.6 every plan over 300 windows falls in the first 60% of its window", () => {
  for (let w = 0; w < 300; w++) {
    const now = START + w * BOT_WINDOW_MS;

    const at = botPlan(bot, "open", 1, 0.6, now)!;

    assert.ok(at - now < 0.6 * BOT_WINDOW_MS, `window ${w}`);
  }
});

test("over 300 windows a bot's plans spread out: some in the first third and some in the last", () => {
  const offsets = Array.from(
    { length: 300 },
    (_, w) => (botPlan(bot, "list:g1", 1, 0.9, START + w * BOT_WINDOW_MS)! - START) % BOT_WINDOW_MS,
  );

  assert.ok(offsets.some((o) => o < 0.3 * BOT_WINDOW_MS));
  assert.ok(offsets.some((o) => o > 0.6 * BOT_WINDOW_MS));
});

// ── Sad ─────────────────────────────────────────────────────────────

test("with chance 0 a bot never plans", () => {
  for (let w = 0; w < 300; w++) assert.equal(botPlan(bot, "open", 0, 0.9, START + w * BOT_WINDOW_MS), null);
});

test("with chance 0.6 a bot sits out 30-50% of 1,000 windows", () => {
  let out = 0;
  for (let w = 0; w < 1000; w++) if (botPlan(bot, "open", 0.6, 0.6, START + w * BOT_WINDOW_MS) === null) out++;

  assert.ok(out >= 300 && out <= 500, String(out));
});
