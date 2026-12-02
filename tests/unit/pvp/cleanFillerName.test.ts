/** cleanFillerName: hides the old "bot-" prefix on a filler's name; leaves people's names alone. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { BOT_IDS } from "@/domain/pvp/bots";
import { cleanFillerName } from "@/domain/pvp/fillers";

const bot = BOT_IDS[0];

test("a filler's 'bot-' prefix is removed, in any case", () => {
  assert.equal(cleanFillerName(bot, "bot-marcus"), "marcus");
  assert.equal(cleanFillerName(bot, "BOT-marcus"), "marcus");
});

test("a filler name without the prefix, or with 'bot' inside it, is left alone", () => {
  assert.equal(cleanFillerName(bot, "marcus"), "marcus");
  assert.equal(cleanFillerName(bot, "robot-x"), "robot-x");
});

test("a person named 'bot-jane' keeps their name", () => {
  assert.equal(cleanFillerName(randomUUID(), "bot-jane"), "bot-jane");
});

test("an empty name stays empty", () => {
  assert.equal(cleanFillerName(bot, ""), "");
});
