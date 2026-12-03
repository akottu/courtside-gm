/** botCounts: the bots' votes on a day's poll so far, given how far through the Eastern day it is. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { botCounts, botVotes } from "@/domain/progression/dailyPoll";
import { BOT_IDS } from "@/domain/pvp/bots";

const DAYS = Array.from({ length: 28 }, (_, i) => `2026-12-${String(i + 1).padStart(2, "0")}`);

test("by midnight every bot has voted once and the bots split exactly evenly", () => {
  for (const day of DAYS) {
    const [a, b] = botCounts(day, 1);
    assert.equal(a, b, day);
    assert.equal(a + b, botVotes(), day);
  }
});

test("the count never goes down as the day goes on", () => {
  for (const day of DAYS) {
    let prev: [number, number] = [0, 0];
    for (let t = 0; t <= 100; t++) {
      const now = botCounts(day, t / 100);
      assert.ok(now[0] >= prev[0] && now[1] >= prev[1], `${day} at ${t}%`);
      prev = now;
    }
  }
});

test("no bot has voted before 7 AM Eastern", () => {
  for (const day of DAYS) assert.deepEqual(botCounts(day, 6.99 / 24), [0, 0], day);
});

test("every bot has voted by 11 PM Eastern", () => {
  for (const day of DAYS) assert.deepEqual(botCounts(day, 23 / 24), botCounts(day, 1), day);
});

test("past midnight (a fraction over 1) counts the same as midnight", () => {
  assert.deepEqual(botCounts("2026-12-01", 5), botCounts("2026-12-01", 1));
});

test("a time of day that isn't a real fraction (NaN, negative) counts no bot votes", () => {
  for (const fraction of [Number.NaN, -1, -0.5]) {
    assert.deepEqual(botCounts("2026-12-01", fraction), [0, 0], String(fraction));
  }
});
// Sad path: "no bot has voted before 7 AM" above is the not-yet case. The day key comes from pollDay()
// on the server, never a request, so a malformed day isn't tested.

test("botVotes: every bot account votes, less one when there's an odd number of them so the split is even", () => {
  const n = botVotes();
  assert.equal(n % 2, 0, "an even number of bot votes");
  assert.ok(n <= BOT_IDS.length && n > BOT_IDS.length - 2, `${n} of ${BOT_IDS.length} bots vote`);
});
