// The bots' stable dice (botRoll, src/domain/pvp/bots.ts): the same keys give
// the same number in [0, 1) on every server, with nothing stored. Every bot
// schedule and errand is built on it.
// Sad path: n/a, a hash with no refusal case. Invalid input: n/a, called only with the code's own keys.
import assert from "node:assert/strict";
import { test } from "node:test";
import { botRoll } from "@/domain/pvp/bots";

const ROLLS = Array.from({ length: 5000 }, (_, i) => botRoll("bot-roll-test", i, "go"));

test("the same keys give the same number every time", () => {
  assert.equal(botRoll("b01", "open", 12345, "at"), botRoll("b01", "open", 12345, "at"));
});

test("5,000 rolls are all in [0, 1)", () => {
  for (const r of ROLLS) assert.ok(r >= 0 && r < 1, String(r));
});

test("5,000 rolls on neighbouring keys spread evenly: each tenth of [0, 1) gets 8-12% of them", () => {
  const tenths = Array(10).fill(0);
  for (const r of ROLLS) tenths[Math.floor(r * 10)]++;

  tenths.forEach((n, i) => assert.ok(n >= 400 && n <= 600, `tenth ${i}: ${n}`));
});

test("rolls for neighbouring windows are unrelated: within 0.05 of the one before in 5-15% of 5,000 windows", () => {
  // Independent rolls land that close about 10% of the time.
  let close = 0;
  for (let w = 332_000; w < 337_000; w++) if (Math.abs(botRoll("pair", w + 1) - botRoll("pair", w)) < 0.05) close++;

  assert.ok(close >= 250 && close <= 750, String(close));
});

test("changing one key, or their order, changes the roll", () => {
  const base = botRoll("b01", "open", 7);

  assert.notEqual(botRoll("b01", "open", 8), base);
  assert.notEqual(botRoll("b02", "open", 7), base);
  assert.notEqual(botRoll("open", "b01", 7), base);
});
