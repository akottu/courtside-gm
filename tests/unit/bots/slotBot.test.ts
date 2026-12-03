// Which bot plays a day's nth game (botForSlot, src/domain/pvp/botSchedule.ts;
// the bot tick calls it for each solo game and for both sides of a duel).
import assert from "node:assert/strict";
import { test } from "node:test";
import { BOTS, type Bot } from "@/domain/pvp/bots";
import { botForSlot } from "@/domain/pvp/botSchedule";

const DAY = "2026-12-01";
const ONLINE = [BOTS[0], BOTS[1]];

/** Games per bot id over the day's first `slots` slots. */
function gamesBy(slots: number, online: Bot[]) {
  const games = new Map<string, number>();
  for (let slot = 0; slot < slots; slot++) {
    const b = botForSlot(DAY, slot, online);
    games.set(b.id, (games.get(b.id) ?? 0) + 1);
  }
  return games;
}

// ── Happy ───────────────────────────────────────────────────────────

test("over 2,000 slots every bot plays at least once", () => {
  const games = gamesBy(2000, ONLINE);
  for (const bot of BOTS) assert.ok((games.get(bot.id) ?? 0) > 0, bot.name);
});

test("over 2,000 slots each bot plays at least twice as many games while online as while offline", () => {
  // The same bot against itself, so its own appetite for games can't decide it.
  for (const bot of BOTS) {
    const online = gamesBy(2000, [bot]).get(bot.id) ?? 0;
    const offline = gamesBy(2000, []).get(bot.id) ?? 0;
    assert.ok(online >= 2 * offline, `${bot.name}: ${online} online, ${offline} offline`);
  }
});

test("the same day and slot always get the same bot", () => {
  for (const slot of [0, 7, "duel-3", "solo-12"]) {
    assert.equal(botForSlot(DAY, slot, ONLINE).id, botForSlot(DAY, slot, ONLINE).id, `${slot}`);
  }
});

test("the next day's first 50 slots get a different sequence of bots", () => {
  const day = (d: string) => Array.from({ length: 50 }, (_, slot) => botForSlot(d, slot, ONLINE).id);
  assert.notDeepEqual(day("2026-12-02"), day(DAY));
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a duel's second side is never the bot already chosen for the first", () => {
  for (let slot = 0; slot < 2000; slot++) {
    const host = botForSlot(DAY, `duel-${slot}`, ONLINE);
    const guest = botForSlot(DAY, `duel-${slot}`, ONLINE, host);
    assert.notEqual(guest.id, host.id, `slot ${slot}`);
  }
});

// ── Invalid input ───────────────────────────────────────────────────

test("with no bots online, or an online list of unknown bots, a real bot still plays every slot", () => {
  const ids = new Set(BOTS.map((b) => b.id));
  const stranger: Bot = { id: "not-a-bot", name: "stranger", skill: "starter" };
  for (const online of [[], [stranger]]) {
    for (let slot = 0; slot < 200; slot++) assert.ok(ids.has(botForSlot(DAY, slot, online).id), `slot ${slot}`);
  }
});
