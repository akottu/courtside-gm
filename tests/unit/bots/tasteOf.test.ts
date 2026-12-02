// A bot's taste (tasteOf, src/domain/pvp/botWardrobe.ts): the team it roots for
// and whether it spends flashily. Listed bots have their own; any other bot
// gets one drawn from its id, the same every time.
// Sad path: n/a, a lookup with no refusal case. An unknown bot is covered in botErrand.test.ts.
import assert from "node:assert/strict";
import { test } from "node:test";
import { BOT_TASTES, tasteOf } from "@/domain/pvp/botWardrobe";
import { BOTS } from "@/domain/pvp/bots";

test("each listed bot gets the taste listed under its name, not a drawn one", () => {
  for (const bot of BOTS) assert.deepEqual(tasteOf(bot), BOT_TASTES[bot.name], bot.name);
});

test("a bot that isn't listed gets the same drawn taste on 20 calls", () => {
  const extra = { id: "b0100000-0000-0000-0000-000000000099", name: "newbot", skill: "pro" as const };

  const first = tasteOf(extra);

  for (let i = 0; i < 20; i++) assert.deepEqual(tasteOf({ ...extra }), first);
});
