// The errand a bot runs on a visit: buy or wear a jersey, name color or ring it
// has earned, change its title, or buy a pool (planBotErrand,
// src/domain/pvp/botWardrobe.ts; src/server/botWardrobe.ts carries it out).
import assert from "node:assert/strict";
import { test } from "node:test";
import { cosmeticPrice } from "@/domain/progression/lockerSlots";
import { parseTierItem } from "@/domain/progression/cosmeticTiers";
import { ACHIEVEMENTS } from "@/domain/progression/achievements";
import { COINS } from "@/domain/progression/coins";
import { FRANCHISES } from "@/domain/progression/cosmetics";
import { isPremiumItem } from "@/domain/progression/premiumCosmetics";
import { BOTS, type Bot } from "@/domain/pvp/bots";
import { BOT_RESERVE, planBotErrand, tasteOf, type Wardrobe } from "@/domain/pvp/botWardrobe";

/** Every achievement that unlocks something, so every kind of errand has items. */
const ALL_UNLOCKS = ACHIEVEMENTS.filter((a) => a.reward).map((a) => a.id);

/** A fresh wardrobe for a bot that has earned everything, has coins to spare and a picture on. */
const richWardrobe = (overrides: Partial<Wardrobe> = {}): Wardrobe => ({
  coins: 100_000,
  style: { avatar: "jersey:23:Bulls" },
  cosmetics: [],
  achievements: [...ALL_UNLOCKS],
  pools: [{ id: "lakers-legends", name: "Lakers Legends", cost: 500 }],
  ...overrides,
});

/** The shop's price for a cosmetic id, or undefined if the shop doesn't sell it. */
const shopPrice = (item: string): number | undefined => cosmeticPrice(item) ?? undefined;

/** Whether an item needs an achievement first: a jersey, or a Premium court or banner (names and rings are just bought). */
function needsUnlock(item: string): boolean {
  const it = parseTierItem(item);
  return !it || it.slot === "jersey" || (it.slot !== "color" && it.slot !== "ring" && isPremiumItem(it.slot, it.key));
}

// ── Happy ───────────────────────────────────────────────────────────

test("over 40 visits per bot, purchases are only shop items or offered pools, at the shop's price", () => {
  let buys = 0;
  for (const bot of BOTS) {
    for (let visit = 0; visit < 40; visit++) {
      const buy = planBotErrand(bot, richWardrobe(), visit)?.buy;
      if (!buy) continue;
      buys++;
      if (buy.column === "purchased_pools") {
        assert.deepEqual(buy, { column: "purchased_pools", item: "lakers-legends", cost: 500 });
      } else {
        assert.equal(buy.cost, shopPrice(buy.item), `${bot.name} bought ${buy.item}`);
      }
    }
  }
  assert.ok(buys > 50, `expected plenty of purchases, got ${buys}`);
});

test("the same bot, wardrobe and visit always plan the same errand", () => {
  for (const bot of BOTS) {
    for (let visit = 0; visit < 40; visit++) {
      assert.deepEqual(planBotErrand(bot, richWardrobe(), visit), planBotErrand(bot, richWardrobe(), visit));
    }
  }
});

test("a bot with no picture yet buys a jersey and puts it on, even with only the jersey's price in coins", () => {
  const first = planBotErrand(BOTS[2], richWardrobe({ coins: COINS.JERSEY_COST, style: { avatar: null } }), 7);
  assert.ok(first?.buy?.item.startsWith("jersey:"), JSON.stringify(first));
  assert.equal(first?.buy?.cost, COINS.JERSEY_COST);
  assert.ok(first?.wear?.avatar?.startsWith("jersey:"), JSON.stringify(first));
});

test("a bot that has earned nothing still buys Premium rings and their upgrades: rings are just bought", () => {
  const premium = new Set<string>();
  for (const bot of BOTS)
    for (let visit = 0; visit < 200; visit++) {
      const item = planBotErrand(bot, richWardrobe({ achievements: [], pools: [] }), visit)?.buy?.item ?? "";
      const it = parseTierItem(item);
      if (it?.slot === "ring" && isPremiumItem("ring", it.key)) premium.add(item);
    }
  assert.ok(premium.size > 0, "some bot bought a Premium ring");
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a bot that has earned nothing and has no pools on offer buys only what needs no achievement (Colors, Teams, any name or ring)", () => {
  for (const bot of BOTS) {
    for (let visit = 0; visit < 40; visit++) {
      const a = planBotErrand(bot, richWardrobe({ achievements: [], pools: [] }), visit);
      assert.ok(!a?.buy || !needsUnlock(a.buy.item), `${bot.name} bought ${a?.buy?.item}`);
    }
  }
});

test("a bot with a picture keeps its cushion: with 10 coins over it (50 flashy, 250 saver) it buys nothing", () => {
  for (const bot of BOTS) {
    const reserve = tasteOf(bot).flashy ? BOT_RESERVE.flashy : BOT_RESERVE.saver;
    for (let visit = 0; visit < 40; visit++) {
      const a = planBotErrand(bot, richWardrobe({ coins: reserve + 10 }), visit);
      assert.ok(!a?.buy, `${bot.name} bought ${a?.buy?.item}`);
    }
  }
});

test("running a visit again after its errand is done buys and changes nothing", () => {
  for (const bot of BOTS) {
    for (let visit = 0; visit < 20; visit++) {
      const w = richWardrobe();
      const a = planBotErrand(bot, w, visit);
      if (!a) continue;
      if (a.buy?.column === "purchased_cosmetics") w.cosmetics.push(a.buy.item);
      if (a.buy?.column === "purchased_pools") w.pools = w.pools.filter((p) => p.id !== a.buy!.item);
      if (a.buy) w.coins -= a.buy.cost;
      if (a.wear) w.style = a.wear;
      const again = planBotErrand(bot, w, visit);
      assert.ok(!again?.buy, `${bot.name} visit ${visit} bought twice`);
      assert.equal(again?.wear, undefined, `${bot.name} visit ${visit} changed again`);
    }
  }
});

test("a bot that already owns the item it picks puts it on without paying again", () => {
  let checked = 0;
  for (const bot of BOTS) {
    for (let visit = 0; visit < 40; visit++) {
      const bought = planBotErrand(bot, richWardrobe(), visit);
      if (bought?.buy?.column !== "purchased_cosmetics") continue;
      // Same visit, but the item is already in its closet (not worn).
      const owned = planBotErrand(bot, richWardrobe({ cosmetics: [bought.buy.item] }), visit);
      assert.equal(owned?.buy, undefined, `${bot.name} paid again for ${bought.buy.item}`);
      assert.deepEqual(owned?.wear, bought.wear, `${bot.name} visit ${visit}`);
      checked++;
    }
  }
  assert.ok(checked > 0);
});

test("a bot never buys a premium upgrade without the tier below, and never steps down from a tier it owns", () => {
  let upgrades = 0;
  for (const bot of BOTS) {
    for (let visit = 0; visit < 200; visit++) {
      const fresh = planBotErrand(bot, richWardrobe(), visit);
      assert.ok(!/@[23]$/.test(fresh?.buy?.item ?? ""), `${bot.name} skipped a tier: ${fresh?.buy?.item}`);
      const owner = richWardrobe({ cosmetics: ["ring:dynasty", "ring:dynasty@2", "ring:dynasty@3", "ring:prism"] });
      const a = planBotErrand(bot, owner, visit);
      if (a?.wear?.ring === "dynasty") assert.equal(a.wear.ringTier, 3, `${bot.name} stepped down`);
      if (a?.buy?.item.endsWith("@2") || a?.buy?.item.endsWith("@3")) {
        // Only Prism's II (it owns Prism's I); or a Premium name's II, with its I in hand (none is).
        assert.equal(a.buy.item, "ring:prism@2", `${bot.name} upgraded without the tier below`);
        upgrades++;
      }
    }
  }
  assert.ok(upgrades > 0, "a bot that owns a tier I does upgrade it");
});

// ── Invalid input ───────────────────────────────────────────────────

test("achievement ids that don't exist unlock nothing: the bot buys only what needs no achievement and takes no title", () => {
  for (const bot of BOTS) {
    for (let visit = 0; visit < 40; visit++) {
      const a = planBotErrand(bot, richWardrobe({ achievements: ["no-such-achievement"], pools: [] }), visit);
      assert.ok(a === null || (a.buy && !needsUnlock(a.buy.item)), `${bot.name} visit ${visit}: ${a?.note}`);
      assert.equal(a?.wear?.title, undefined);
    }
  }
});

test("a bot missing from the taste list still roots for a real franchise and buys only shop items", () => {
  const stranger: Bot = { id: "b0100000-0000-0000-0000-0000000000ff", name: "newbot", skill: "starter" };
  assert.ok(
    FRANCHISES.some((f) => f.id === tasteOf(stranger).team),
    tasteOf(stranger).team,
  );
  for (let visit = 0; visit < 40; visit++) {
    const buy = planBotErrand(stranger, richWardrobe({ pools: [] }), visit)?.buy;
    if (buy) assert.equal(buy.cost, shopPrice(buy.item), buy.item);
  }
});

test("a bot with negative coins buys nothing, with or without a picture yet", () => {
  for (const bot of BOTS) {
    for (let visit = 0; visit < 40; visit++) {
      for (const style of [{ avatar: "jersey:23:Bulls" }, { avatar: null }]) {
        const a = planBotErrand(bot, richWardrobe({ coins: -100_000, style }), visit);
        assert.ok(!a?.buy, `${bot.name} bought ${a?.buy?.item}`);
      }
    }
  }
});
