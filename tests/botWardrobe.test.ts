import assert from "node:assert/strict";
import { test } from "node:test";
import { BOTS } from "@/domain/pvp/bots";
import { BOT_RESERVE, BOT_TASTES, planBotErrand, tasteOf, type Wardrobe } from "@/domain/pvp/botWardrobe";
import { ACHIEVEMENTS } from "@/domain/progression/achievements";
import { COINS } from "@/domain/progression/coins";
import { FRANCHISES, NAME_COLORS, RINGS } from "@/domain/progression/cosmetics";

/** Every achievement that unlocks something, so every kind of errand has items. */
const ALL_UNLOCKS = ACHIEVEMENTS.filter((a) => a.reward).map((a) => a.id);
const rich: Wardrobe = {
  coins: 100_000,
  style: { avatar: "jersey:23:Bulls" },
  cosmetics: [],
  achievements: ALL_UNLOCKS,
  pools: [{ id: "lakers-legends", name: "Lakers Legends", cost: 500 }],
};

test("every bot has a real team", () => {
  for (const bot of BOTS)
    assert.ok(
      FRANCHISES.some((f) => f.id === tasteOf(bot).team),
      bot.name,
    );
  assert.equal(Object.keys(BOT_TASTES).length, BOTS.length);
});

test("errands are deterministic and only use the real catalog", () => {
  let buys = 0;
  for (const bot of BOTS) {
    for (let visit = 0; visit < 40; visit++) {
      const a = planBotErrand(bot, rich, visit);
      assert.deepEqual(a, planBotErrand(bot, rich, visit));
      if (!a?.buy) continue;
      buys++;
      const [kind, key] = a.buy.item.split(":");
      if (a.buy.column === "purchased_pools") assert.equal(a.buy.item, "lakers-legends");
      else if (kind === "color") assert.equal(a.buy.cost, NAME_COLORS[key].cost);
      else if (kind === "ring") assert.equal(a.buy.cost, RINGS[key].cost);
      else assert.equal(a.buy.cost, COINS.JERSEY_COST);
    }
  }
  assert.ok(buys > 50, `expected plenty of purchases, got ${buys}`);
});

test("a bot only wears what it has earned", () => {
  const bot = BOTS[0];
  const none: Wardrobe = { ...rich, achievements: [], pools: [] };
  for (let visit = 0; visit < 40; visit++) {
    const a = planBotErrand(bot, none, visit);
    assert.ok(!a?.buy, "bought something it hadn't unlocked");
  }
});

test("a bot keeps its cushion, except for its first picture", () => {
  for (const bot of BOTS) {
    const reserve = tasteOf(bot).flashy ? BOT_RESERVE.flashy : BOT_RESERVE.saver;
    const poor: Wardrobe = { ...rich, coins: reserve + 10 };
    for (let visit = 0; visit < 40; visit++) assert.ok(!planBotErrand(bot, poor, visit)?.buy, bot.name);
  }
  // No picture yet: it buys a jersey even if that dips into the cushion.
  const bare: Wardrobe = { ...rich, coins: COINS.JERSEY_COST, style: { avatar: null } };
  const first = planBotErrand(BOTS[2], bare, 7);
  assert.ok(first?.buy?.item.startsWith("jersey:"));
  assert.ok(first?.wear?.avatar?.startsWith("jersey:"));
});

test("running a visit again after the errand does nothing", () => {
  for (const bot of BOTS) {
    for (let visit = 0; visit < 20; visit++) {
      const w: Wardrobe = { ...rich, style: { ...rich.style }, cosmetics: [...rich.cosmetics], pools: [...rich.pools] };
      const a = planBotErrand(bot, w, visit);
      if (!a) continue;
      if (a.buy?.column === "purchased_cosmetics") w.cosmetics.push(a.buy.item);
      if (a.buy?.column === "purchased_pools") w.pools = w.pools.filter((p) => p.id !== a.buy!.item);
      if (a.wear) w.style = a.wear;
      if (a.buy) w.coins -= a.buy.cost;
      const again = planBotErrand(bot, w, visit);
      assert.ok(!again?.buy, `${bot.name} visit ${visit} bought twice`);
      assert.equal(again?.wear, undefined, `${bot.name} visit ${visit} changed again`);
    }
  }
});
