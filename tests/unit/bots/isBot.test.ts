// Whether an account is one of the bots (isBot, src/domain/pvp/bots.ts). The
// server relies on it to keep bots out of payouts, analytics and account
// deletion, and to rate their games like a person's.
import assert from "node:assert/strict";
import { test } from "node:test";
import { BOTS, isBot } from "@/domain/pvp/bots";

// ── Happy ───────────────────────────────────────────────────────────

test("every bot account's id is a bot", () => {
  for (const b of BOTS) assert.equal(isBot(b.id), true, b.name);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a person's account id is not a bot", () => {
  assert.equal(isBot("6f1c2a9e-3b4d-4e5f-8a7b-9c0d1e2f3a4b"), false);
});

test("an id one digit past the last bot's is not a bot", () => {
  assert.equal(isBot("b0100000-0000-0000-0000-000000000011"), false);
});

test("a bot's name is not its id: 'marcusr' is not a bot id", () => {
  assert.equal(isBot(BOTS[0].name), false);
});

// ── Invalid input ───────────────────────────────────────────────────

test("no id (null, undefined or empty) is not a bot", () => {
  assert.equal(isBot(null), false);
  assert.equal(isBot(undefined), false);
  assert.equal(isBot(""), false);
});
