// The 90-minute window a moment falls in (botWindow, src/domain/pvp/bots.ts):
// each window has its own pair of bots online. Windows are counted from the
// Unix epoch, so they don't depend on the machine's time zone (run under
// TZ=UTC, America/Los_Angeles, Asia/Kolkata).
// Sad path: n/a, every instant is in a window. Invalid input: n/a, the bot tick passes Date.now().
import assert from "node:assert/strict";
import { test } from "node:test";
import { BOT_WINDOW_MS, botWindow } from "@/domain/pvp/bots";

const at = (iso: string) => botWindow(Date.parse(iso));
const iso = (ms: number) => new Date(ms).toISOString();

test("windows start at UTC midnight every 90 minutes: 12:00 UTC opens the 12:00-13:30 window", () => {
  const w = at("2026-11-15T12:00:00Z");

  assert.deepEqual([iso(w.start), iso(w.end)], ["2026-11-15T12:00:00.000Z", "2026-11-15T13:30:00.000Z"]);
});

test("a moment inside a window belongs to it: 13:29:59.999 is still the 12:00 window", () => {
  const w = at("2026-11-15T13:29:59.999Z");

  assert.equal(iso(w.start), "2026-11-15T12:00:00.000Z");
});

test("the window's end is the next window's start, and its index is one more", () => {
  const w = at("2026-11-15T12:45:00Z");
  const next = botWindow(w.end);

  assert.equal(next.start, w.end);
  assert.equal(next.index, w.index + 1);
  assert.equal(w.end - w.start, BOT_WINDOW_MS);
});
