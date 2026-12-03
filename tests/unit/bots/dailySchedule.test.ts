// How many bot games are due by a moment of the Eastern day (dayShareBy,
// soloDueBy, duelsDueBy in src/domain/pvp/botSchedule.ts; the bot tick plays
// whatever is due and not yet played).
import assert from "node:assert/strict";
import { test } from "node:test";
import { BOT_DUELS_PER_DAY, BOT_SOLO_PER_DAY, dayShareBy, duelsDueBy, soloDueBy } from "@/domain/pvp/botSchedule";

// ── Happy ───────────────────────────────────────────────────────────

test("by the end of the day (minute 1440) all the day's solo games and duels are due", () => {
  assert.equal(dayShareBy(1440), 1);
  assert.equal(soloDueBy(1440), BOT_SOLO_PER_DAY);
  assert.equal(duelsDueBy(1440), BOT_DUELS_PER_DAY);
});

test("the games due never go down as the day goes on, minute by minute", () => {
  let share = 0;
  let solo = 0;
  let duels = 0;
  for (let m = 0; m <= 1440; m++) {
    assert.ok(dayShareBy(m) >= share, `share fell at minute ${m}`);
    assert.ok(soloDueBy(m) >= solo, `solo fell at minute ${m}`);
    assert.ok(duelsDueBy(m) >= duels, `duels fell at minute ${m}`);
    share = dayShareBy(m);
    solo = soloDueBy(m);
    duels = duelsDueBy(m);
  }
});

test("the 8pm hour has more than three times the games of the 4am hour", () => {
  const hour = (h: number) => dayShareBy((h + 1) * 60) - dayShareBy(h * 60);
  assert.ok(hour(20) > 3 * hour(4), `8pm ${hour(20)}, 4am ${hour(4)}`);
});

test("games come due through an hour, not all at its start: half past is halfway between the hour's ends", () => {
  const start = dayShareBy(19 * 60);
  const end = dayShareBy(20 * 60);
  assert.ok(Math.abs(dayShareBy(19 * 60 + 30) - (start + end) / 2) < 1e-12);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("at midnight (minute 0) no games are due", () => {
  assert.equal(dayShareBy(0), 0);
  assert.equal(soloDueBy(0), 0);
  assert.equal(duelsDueBy(0), 0);
});

test("one minute in, no solo game or duel is due yet (games come due whole, not rounded up)", () => {
  assert.ok(dayShareBy(1) > 0);
  assert.equal(soloDueBy(1), 0);
  assert.equal(duelsDueBy(1), 0);
});

// ── Invalid input ───────────────────────────────────────────────────

test("minutes before midnight count as midnight, and minutes past the day's end as the end", () => {
  for (const m of [-1, -600]) assert.equal(dayShareBy(m), 0, `${m}`);
  for (const m of [1441, 3000]) {
    assert.equal(dayShareBy(m), 1, `${m}`);
    assert.equal(soloDueBy(m), BOT_SOLO_PER_DAY);
    assert.equal(duelsDueBy(m), BOT_DUELS_PER_DAY);
  }
});
