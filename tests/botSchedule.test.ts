import assert from "node:assert/strict";
import { test } from "node:test";
import { BOTS } from "@/domain/pvp/bots";
import {
  BOT_DUELS_PER_DAY,
  BOT_SOLO_PER_DAY,
  botForSlot,
  dayShareBy,
  duelsDueBy,
  easternClock,
  modeForSlot,
  soloDueBy,
} from "@/domain/pvp/botSchedule";

test("a day's games: none at midnight, all by the end, more in the evening", () => {
  assert.equal(dayShareBy(0), 0);
  assert.equal(dayShareBy(1440), 1);
  assert.equal(soloDueBy(1440), BOT_SOLO_PER_DAY);
  assert.equal(duelsDueBy(1440), BOT_DUELS_PER_DAY);
  // At least 200 games a day, counting each duel once.
  assert.ok(BOT_SOLO_PER_DAY + BOT_DUELS_PER_DAY >= 200);
  let last = 0;
  for (let m = 0; m <= 1440; m += 10) {
    assert.ok(dayShareBy(m) >= last);
    last = dayShareBy(m);
  }
  const hour = (h: number) => dayShareBy((h + 1) * 60) - dayShareBy(h * 60);
  assert.ok(hour(20) > 3 * hour(4), "evenings are busier than 4am");
});

test("the Eastern clock", () => {
  // 5:40pm EST on Dec 1 is 22:40 UTC.
  const c = easternClock(Date.parse("2026-12-01T22:40:30Z"));
  assert.equal(c.day, "2026-12-01");
  assert.equal(c.minutes, 17 * 60 + 40.5);
  assert.equal(new Date(c.midnight).toISOString(), "2026-12-01T05:00:00.000Z");
  // Just after midnight Eastern is still the previous UTC day.
  assert.equal(easternClock(Date.parse("2026-12-02T04:59:00Z")).day, "2026-12-01");
  assert.equal(easternClock(Date.parse("2026-12-02T05:01:00Z")).day, "2026-12-02");
});

test("every bot plays, the online ones most, and a duel has two sides", () => {
  const online = [BOTS[0], BOTS[1]];
  const games = new Map<string, number>();
  for (let slot = 0; slot < 2000; slot++) {
    const b = botForSlot("2026-12-01", slot, online);
    games.set(b.id, (games.get(b.id) ?? 0) + 1);
    const other = botForSlot("2026-12-01", slot, online, b);
    assert.notEqual(other.id, b.id);
  }
  assert.equal(games.size, BOTS.length);
  const avgOthers = BOTS.slice(2).reduce((s, b) => s + (games.get(b.id) ?? 0), 0) / (BOTS.length - 2);
  assert.ok((games.get(BOTS[0].id)! + games.get(BOTS[1].id)!) / 2 > avgOthers);
  assert.equal(botForSlot("d", 7, online).id, botForSlot("d", 7, online).id);
});

test("modes: about two in five Standard, every other mode turns up", () => {
  const others = ["blacktop", "mystery", "gauntlet"] as const;
  const seen = new Map<string, number>();
  for (let slot = 0; slot < 1000; slot++) {
    const m = modeForSlot("2026-12-01", slot, others);
    seen.set(m, (seen.get(m) ?? 0) + 1);
  }
  const std = seen.get("standard")! / 1000;
  assert.ok(std > 0.33 && std < 0.47, `standard share ${std}`);
  for (const m of others) assert.ok((seen.get(m) ?? 0) > 100, m);
});
