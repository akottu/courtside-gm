// A CPU's bid in Read the Room, a player at a time (roomBrainBid,
// src/domain/cpu/groupBrain.ts): the middle bid wins, so a CPU that wants the
// player bids what it reads as the middle of the room (everyone's plain group
// bid, its own included), and passes when it doesn't want him.
import assert from "node:assert/strict";
import { test } from "node:test";
import { CPU_TIER_IDS } from "@/domain/cpu/cpu";
import { readTheRoom, roomBrainBid } from "@/domain/cpu/groupBrain";
import { assertLegal, groupStart } from "../../helpers/cpu";

// ── Happy ────────────────────────────────────────────────────────────

test("the Legend bids exactly the middle of the room as it reads it, which isn't always its own price", () => {
  let bid = 0;
  let differs = 0;
  for (let k = 0; k < 40; k++) {
    const start = groupStart(`room-legend:${k}`, 8);
    const read = readTheRoom(start, 0, "legend");
    const a = roomBrainBid(start, 0, "legend");
    if (read.own === null || read.middle === null || read.middle > read.own * 2 + 2) {
      assert.deepEqual(a, { passed: true, amount: 0 }, `draft ${k}`);
      continue;
    }
    bid++;
    if (read.middle !== read.own) differs++;
    assert.deepEqual(a, { passed: false, amount: Math.min(start.seats[0].budget, read.middle) }, `draft ${k}`);
  }
  assert.ok(bid >= 20, `it bid in ${bid} of 40`);
  assert.ok(differs > 0, "somewhere the middle wasn't its own price");
});

test("the room it reads is one bid per GM still bidding who'd bid, its own included, low to high, the middle marked", () => {
  for (let k = 0; k < 10; k++) {
    const start = groupStart(`room-read:${k}`, 8);
    const read = readTheRoom(start, 3, "hall-of-fame");
    if (read.own === null) continue;
    assert.ok(read.room.length >= 1 && read.room.length <= 8);
    assert.ok(read.room.includes(read.own));
    assert.deepEqual(
      read.room,
      [...read.room].sort((a, b) => a - b),
    );
    assert.equal(read.middle, read.room[Math.floor((read.room.length - 1) / 2)]);
  }
});

test("a GM it reads twice is read the same way: the same bid on the same player", () => {
  const start = groupStart("room-same", 8);
  for (const tier of CPU_TIER_IDS) assert.deepEqual(roomBrainBid(start, 2, tier), roomBrainBid(start, 2, tier), tier);
});

test("every level's bid is whole dollars within its money, on the first player of 10 eight-GM drafts", () => {
  for (let k = 0; k < 10; k++) {
    const start = groupStart(`room-legal:${k}`, 8);
    for (const tier of CPU_TIER_IDS)
      for (let seat = 0; seat < 8; seat++)
        assertLegal(roomBrainBid(start, seat, tier), start.seats[seat].budget, `${tier} seat ${seat}`);
  }
});

// ── Sad ──────────────────────────────────────────────────────────────

test("with no money left it passes: it sits out rather than bid $0", () => {
  const start = groupStart("room-broke", 4);
  const broke = { ...start, seats: start.seats.map((s, i) => (i === 1 ? { ...s, budget: 0 } : s)) };
  for (const tier of CPU_TIER_IDS) assert.deepEqual(roomBrainBid(broke, 1, tier), { passed: true, amount: 0 }, tier);
});

test("once the draft is over there's no one to bid on, so it passes", () => {
  const start = groupStart("room-done", 4);
  assert.deepEqual(roomBrainBid({ ...start, done: true }, 0, "legend"), { passed: true, amount: 0 });
});

// ── Invalid ──────────────────────────────────────────────────────────

test("a seat that isn't at the table passes", () => {
  const start = groupStart("room-no-seat", 4);
  assert.deepEqual(roomBrainBid(start, 9, "legend"), { passed: true, amount: 0 });
});
