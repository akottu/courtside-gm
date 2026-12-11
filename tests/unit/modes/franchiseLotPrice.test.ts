// A Franchise lot's time on the board (lotSchedule, lotPrice, lotExpired, hoursBeforeItCanLeave,
// src/domain/modes/franchise.ts): it leaves at a random time 2 to 3 days after listing, and its
// price drops 15-35% at 3 to 5 random moments before that. Drawn from the lot's id, so everyone agrees.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  hoursBeforeItCanLeave,
  LOT_DROPS,
  LOT_LIFE_HOURS,
  lotExpired,
  lotPrice,
  lotSchedule,
} from "@/domain/modes/franchise";

const H = 3600_000;
const T0 = Date.UTC(2026, 11, 1, 12);
const IDS = Array.from({ length: 200 }, (_, i) => `lot-${i}`);

// ── Happy ────────────────────────────────────────────────────────────

test("every lot leaves 2 to 3 days after listing, with 3 to 5 drops of 15-35% before then", () => {
  for (const id of IDS) {
    const s = lotSchedule(id);
    assert.ok(s.leaveAtHours >= LOT_LIFE_HOURS.min && s.leaveAtHours < LOT_LIFE_HOURS.max, id);
    assert.ok(s.drops.length >= LOT_DROPS.min && s.drops.length <= LOT_DROPS.max, id);
    for (const d of s.drops) {
      assert.ok(d.atHours >= 0 && d.atHours < s.leaveAtHours, id);
      assert.ok(d.keep >= 1 - LOT_DROPS.cut.max && d.keep <= 1 - LOT_DROPS.cut.min, id);
    }
  }
});

test("lots differ: their leaving times and number of drops vary", () => {
  const leaves = new Set(IDS.map((id) => Math.floor(lotSchedule(id).leaveAtHours)));
  const counts = new Set(IDS.map((id) => lotSchedule(id).drops.length));
  assert.ok(leaves.size > 10);
  assert.deepEqual(Array.from(counts).sort(), [3, 4, 5]);
});

test("the same lot always has the same schedule", () => {
  assert.deepEqual(lotSchedule("lot-7"), lotSchedule("lot-7"));
});

test("a lot opens at its price and steps down at each drop, never rising", () => {
  const id = "lot-3";
  const s = lotSchedule(id);
  assert.equal(lotPrice(id, 40, T0, T0), 40);
  let last = 40;
  for (const d of s.drops) {
    const before = lotPrice(id, 40, T0, T0 + Math.floor(d.atHours * H) - 1);
    const after = lotPrice(id, 40, T0, T0 + Math.ceil(d.atHours * H));
    assert.equal(before, last);
    assert.equal(after, Math.max(1, Math.round(before * d.keep)));
    last = after;
  }
  assert.ok(last < 40);
});

test("it's on the board until its leaving time, then gone", () => {
  const id = "lot-11";
  const leave = lotSchedule(id).leaveAtHours * H;
  assert.equal(lotExpired(id, T0, T0 + leave - 1), false);
  assert.equal(lotExpired(id, T0, T0 + leave), true);
  assert.equal(lotExpired(id, new Date(T0).toISOString(), T0 + leave), true);
});

test("before two days it's sure to stay that much longer; after, it could leave any time", () => {
  assert.equal(hoursBeforeItCanLeave(T0, T0), LOT_LIFE_HOURS.min);
  assert.equal(hoursBeforeItCanLeave(T0, T0 + 20 * H), LOT_LIFE_HOURS.min - 20);
  assert.equal(hoursBeforeItCanLeave(T0, T0 + LOT_LIFE_HOURS.min * H), 0);
  assert.equal(hoursBeforeItCanLeave(T0, T0 + 70 * H), 0);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a $1 lot never drops below $1", () => {
  for (const id of IDS.slice(0, 20)) assert.equal(lotPrice(id, 1, T0, T0 + 71 * H), 1);
});

// ── Invalid ──────────────────────────────────────────────────────────

test("a clock behind the listing time is the opening price, and not expired", () => {
  assert.equal(lotPrice("lot-1", 12, T0 + 5 * H, T0), 12);
  assert.equal(lotExpired("lot-1", T0 + 5 * H, T0), false);
});
