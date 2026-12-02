/** shownCounts: the poll counts people see: their votes plus the bots' so far. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { botCounts, botVotes, shownCounts } from "@/domain/progression/dailyPoll";

test("at midnight with no people's votes the poll shows the bots' even split", () => {
  const [a, b] = shownCounts("2026-12-01", [0, 0], 1);
  assert.equal(a, b);
  assert.equal(a + b, botVotes());
});

test("people's votes are added as they are, so they decide the split", () => {
  assert.deepEqual(shownCounts("2026-12-01", [0, 2], 1), [botVotes() / 2, botVotes() / 2 + 2]);
});

test("mid-day, each side shows its own people's votes plus its own bots' votes so far", () => {
  const day = "2026-12-01";
  const fraction = [0.4, 0.5, 0.6, 0.7].find((f) => {
    const [a, b] = botCounts(day, f);
    return a !== b;
  });
  assert.ok(fraction !== undefined, "a time of day when the bots' sides differ");
  const [a, b] = botCounts(day, fraction);
  assert.deepEqual(shownCounts(day, [3, 1], fraction), [3 + a, 1 + b]);
});

test("at the start of the day only people's votes show", () => {
  assert.deepEqual(shownCounts("2026-12-01", [3, 1], 0), [3, 1]);
});

// Invalid input doesn't apply: people's counts are the server's own vote counts from the database, and
// the fraction comes from dayFraction(), clamped to 0..1 (botCounts' own invalid-fraction test is in
// dailyPollBotVotes.test.ts). "At the start of the day only people's votes show" is the sad path.
