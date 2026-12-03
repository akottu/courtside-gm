// New pools joining the Daily Draft rotation (dailyTheme,
// src/domain/progression/dailyThemes.ts): a pool joins on the Eastern day after
// it ships, so a draft people already played that day never changes under them.
// The rest of dailyTheme is in tests/unit/progression/dailyTheme.
// Invalid input: covered there (an invalid date).
import assert from "node:assert/strict";
import { test } from "node:test";
import { dailyTheme } from "@/domain/progression/dailyThemes";

// The pools that shipped on the afternoon of Dec 2, 2026 and join on Dec 3.
const JOINED_DEC_3 = [
  ...["hawks", "nets", "hornets", "cavs", "nuggets", "pistons", "pacers", "clippers", "grizzlies"],
  ...["wolves", "pelicans", "thunder", "magic", "blazers", "kings", "raptors", "jazz", "wizards"],
]
  .map((t) => `${t}-legends`)
  .concat(["celtics-vs-pistons", "knicks-vs-pacers", "lakers-vs-kings", "suns-vs-spurs"])
  .concat(["warriors-vs-rockets", "heat-vs-celtics"]);
const DAY_MS = 86_400_000;
/** Noon Eastern on `days` days from Dec 3, 2026 (negative: before it). */
const noonEastern = (days: number) => new Date(Date.UTC(2026, 11, 3, 17) + days * DAY_MS);

// ── Happy ────────────────────────────────────────────────────────────

test("from the day they join, every new pool comes up within a year", () => {
  const picks = new Set(Array.from({ length: 400 }, (_, i) => dailyTheme(noonEastern(i)).theme.id));
  for (const id of JOINED_DEC_3) assert.ok(picks.has(id), `${id} never came up`);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("the day the pools shipped keeps the draft it was already serving (c-only)", () => {
  // 3pm Eastern on Dec 2: people had been playing c-only since midnight.
  assert.equal(dailyTheme(new Date("2026-12-02T20:00:00Z")).theme.id, "c-only");
});

test("no new pool comes up on any day before it joins", () => {
  const picks = new Set(Array.from({ length: 200 }, (_, i) => dailyTheme(noonEastern(-1 - i)).theme.id));
  for (const id of JOINED_DEC_3) assert.ok(!picks.has(id), `${id} came up before Dec 3`);
});

test("late on Dec 2 Eastern (already Dec 3 in UTC) is still before they join", () => {
  // 04:30 UTC on Dec 3 is 11:30pm on Dec 2 in New York.
  const theme = dailyTheme(new Date("2026-12-03T04:30:00Z")).theme.id;
  assert.equal(theme, "c-only");
});
