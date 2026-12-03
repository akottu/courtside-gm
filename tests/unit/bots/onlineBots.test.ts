// The two bots online in a window (onlineBots, src/domain/pvp/bots.ts): a
// random pair, the same all window on every server, never the same pair twice
// running. It decides which bots join games (botTick, groupOps, matchServer).
// Windows are counted in UTC; run under TZ=UTC, America/Los_Angeles, Asia/Kolkata.
// Invalid input: n/a, the bot tick passes Date.now().
import assert from "node:assert/strict";
import { test } from "node:test";
import { BOT_WINDOW_MS, BOTS, onlineBots } from "@/domain/pvp/bots";

const START = Date.parse("2026-11-15T00:00:00Z");
const pairAt = (window: number) =>
  onlineBots(START + window * BOT_WINDOW_MS)
    .map((b) => b.id)
    .join();

// ── Happy ───────────────────────────────────────────────────────────

test("two different bots are online in a window", () => {
  for (let w = 0; w < 200; w++) {
    const [a, b] = onlineBots(START + w * BOT_WINDOW_MS);
    assert.ok(BOTS.includes(a) && BOTS.includes(b));
    assert.notEqual(a.id, b.id);
  }
});

test("the pair stays the same from a window's first millisecond to its last", () => {
  const w = START + 7 * BOT_WINDOW_MS;

  assert.deepEqual(onlineBots(w), onlineBots(w + BOT_WINDOW_MS - 1));
});

test("over 2,000 windows (about four months) every one of the 45 possible pairs is online at some point", () => {
  const seen = new Set<string>();
  for (let w = 0; w < 2000; w++) seen.add(pairAt(w));

  assert.equal(seen.size, (BOTS.length * (BOTS.length - 1)) / 2);
});

// ── Sad ─────────────────────────────────────────────────────────────

// Three windows in a row that draw the same pair (2026-11-16 03:00, 04:30, 06:00 UTC) put
// isaiahp & gabeh online at both 04:30 and 06:00: the rule compares with the window
// before's drawn pair, not the pair that was actually online.
test(
  "over 20,000 windows the same pair is never online two windows running",
  { todo: "violations.md: onlineBots can repeat a pair right after a bumped window" },
  () => {
    const repeats: string[] = [];
    for (let w = 1; w < 20_000; w++)
      if (pairAt(w) === pairAt(w - 1)) repeats.push(new Date(START + w * BOT_WINDOW_MS).toISOString());

    assert.deepEqual(repeats, []);
  },
);

test("a window that draws the same pair as the window before gets a different pair: 2026-11-15 06:00 UTC", () => {
  // Both the 04:30 and 06:00 windows draw gabeh & treyd (botRoll("pair", window)); 06:00 must move on.
  const w = (Date.parse("2026-11-15T06:00:00Z") - START) / BOT_WINDOW_MS;

  assert.notEqual(pairAt(w), pairAt(w - 1));
});
