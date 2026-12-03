// The mode of a day's nth bot game (modeForSlot, src/domain/pvp/botSchedule.ts):
// Standard about two times in five, otherwise one of the other modes given.
import assert from "node:assert/strict";
import { test } from "node:test";
import { modeForSlot } from "@/domain/pvp/botSchedule";

const DAY = "2026-12-01";
const OTHERS = ["blacktop", "mystery", "gauntlet"] as const;

function modesOver(slots: number, others: readonly string[]) {
  const seen = new Map<string, number>();
  for (let slot = 0; slot < slots; slot++) {
    const m = modeForSlot(DAY, slot, others);
    seen.set(m, (seen.get(m) ?? 0) + 1);
  }
  return seen;
}

// ── Happy ───────────────────────────────────────────────────────────

test("over 1,000 slots Standard is between 36% and 44% of games", () => {
  const std = (modesOver(1000, OTHERS).get("standard") ?? 0) / 1000;
  assert.ok(std > 0.36 && std < 0.44, `standard share ${std}`);
});

test("over 1,000 slots each other mode is played more than 100 times, and nothing else is played", () => {
  const seen = modesOver(1000, OTHERS);
  for (const m of OTHERS) assert.ok((seen.get(m) ?? 0) > 100, m);
  assert.deepEqual(Array.from(seen.keys()).sort(), ["standard", ...OTHERS].sort());
});

test("the same day and slot always get the same mode", () => {
  for (const slot of [0, 9, "duel-4"]) assert.equal(modeForSlot(DAY, slot, OTHERS), modeForSlot(DAY, slot, OTHERS));
});

test("the next day's first 50 slots get a different sequence of modes", () => {
  const day = (d: string) => Array.from({ length: 50 }, (_, slot) => modeForSlot(d, slot, OTHERS));
  assert.notDeepEqual(day("2026-12-02"), day(DAY));
});

// ── Sad ─────────────────────────────────────────────────────────────

test("listing Standard among the other modes doesn't make it more common: the same slots are Standard", () => {
  for (let slot = 0; slot < 1000; slot++) {
    const plain = modeForSlot(DAY, slot, OTHERS);
    const withStd = modeForSlot(DAY, slot, ["standard", ...OTHERS]);
    assert.equal(withStd === "standard", plain === "standard", `slot ${slot}`);
  }
});

// ── Invalid input ───────────────────────────────────────────────────

test(
  "with no other modes given, every slot is Standard",
  { todo: "violations.md: `modeForSlot` with no other modes returns `undefined`" },
  () => {
    for (let slot = 0; slot < 50; slot++) assert.equal(modeForSlot(DAY, slot, []), "standard", `slot ${slot}`);
  },
);
