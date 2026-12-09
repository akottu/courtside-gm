// Configuration: the bot list in code (src/domain/pvp/bots.ts), the bots'
// tastes (src/domain/pvp/botWardrobe.ts), the franchise list
// (src/domain/progression/cosmetics.ts) and the bot accounts the database is
// seeded with (db/seed/bots.sql) agree, and the modes bots play online
// (src/domain/pvp/botSchedule.ts) cover every mode on offer. Not behavior tests.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { BOTS } from "@/domain/pvp/bots";
import { BOT_TASTES } from "@/domain/pvp/botWardrobe";
import { FRANCHISES } from "@/domain/progression/cosmetics";
import { BOT_DUEL_MODES } from "@/domain/pvp/botSchedule";
import { GAME_MODES, LIVE_ONLY_MODES } from "@/domain/modes/modes";

const SEED = readFileSync(join(process.cwd(), "db/seed/bots.sql"), "utf8");

test("the seeded bot profiles are exactly the code's bots, with the same ids and names", () => {
  const profiles = SEED.slice(SEED.indexOf("insert into public.profiles"));
  const seeded = Array.from(profiles.matchAll(/\('([0-9a-f-]{36})', '([^']+)', null\)/g)).map((m) => `${m[1]} ${m[2]}`);
  assert.deepEqual(seeded.sort(), BOTS.map((b) => `${b.id} ${b.name}`).sort());
});

test("every seeded bot profile has its auth.users row", () => {
  const users = SEED.slice(SEED.indexOf("insert into auth.users"), SEED.indexOf("insert into public.profiles"));
  for (const bot of BOTS) assert.ok(users.includes(`'${bot.id}'`), bot.name);
});

test("every bot has a taste, and every taste belongs to a bot", () => {
  assert.deepEqual(Object.keys(BOT_TASTES).sort(), BOTS.map((b) => b.name).sort());
});

test("every bot's team is a real franchise", () => {
  const ids = new Set(FRANCHISES.map((f) => f.id));
  for (const [name, taste] of Object.entries(BOT_TASTES)) assert.ok(ids.has(taste.team), `${name}: ${taste.team}`);
});

test("bots play every head-to-head mode on offer online except the live-only ones, and no retired mode", () => {
  const offered = GAME_MODES.filter((m) => m.available).map((m) => m.id);
  assert.deepEqual([...BOT_DUEL_MODES].sort(), offered.filter((m) => !LIVE_ONLY_MODES.includes(m)).sort());
  for (const m of ["pick-auction", "stock-market", "steal"]) assert.ok(BOT_DUEL_MODES.includes(m as never), m);
  for (const m of ["falling-price", "bidding-war", "franchise-tag", "cut-and-choose"])
    assert.ok(!BOT_DUEL_MODES.includes(m as never), m);
});
