/**
 * Downhill: each side's real bid caps its next one; passes and $0 bids leave the cap alone.
 * Invalid bids (over budget, negative) are clamped by resolveRound for every mode; see secondPrice.test.ts. downhillCap
 * itself only reads the state's own record, so its edge case is a cap of $0 (tested).
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { createModeDraft, downhillCap, resolveRound, settle, type DraftState } from "@/domain/draft/draft";
import { drawPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";

const draft = (): DraftState =>
  withSeed("dh", () => ({
    ...createModeDraft({ category: "modern-day", pool: drawPool("modern-day"), difficulty: "starter" }),
    downhill: { user: null, cpu: null },
  }));
const bid = (amount: number) => ({ passed: false as const, amount });
const PASS = { passed: true as const };

/** A draft after one round where the user bid $6 and the CPU $3 (caps now $5 and $2). */
const afterSixAndThree = () => settle(withSeed("dh1", () => resolveRound(draft(), bid(6), bid(3))));

test("before any bid there is no cap", () => {
  assert.equal(downhillCap(draft(), "user"), Infinity);
});

test("a real bid caps that side's next bid at a dollar less", () => {
  const s = afterSixAndThree();
  assert.equal(downhillCap(s, "user"), 5);
  assert.equal(downhillCap(s, "cpu"), 2);
});

test("a bid over the cap is held to the cap, and the cap drops again", () => {
  const s = withSeed("dh2", () => resolveRound(afterSixAndThree(), bid(9), PASS));
  assert.equal(s.reveal?.userBid, 5);
  assert.equal(downhillCap(s, "user"), 4);
});

test("a pass and a $0 bid leave the caps alone", () => {
  const s = withSeed("dh3", () => resolveRound(afterSixAndThree(), PASS, bid(0)));
  assert.equal(downhillCap(s, "user"), 5);
  assert.equal(downhillCap(s, "cpu"), 2);
});

test("the cap never goes below $0, so $0 is always allowed", () => {
  assert.equal(downhillCap({ downhill: { user: 0, cpu: 1 } }, "user"), 0);
  assert.equal(downhillCap({ downhill: { user: 0, cpu: 1 } }, "cpu"), 0);
});

test("a draft that isn't Downhill has no cap and keeps no Downhill record", () => {
  const plain = withSeed("dh-plain", () =>
    createModeDraft({ category: "modern-day", pool: drawPool("modern-day"), difficulty: "starter" }),
  );
  assert.equal(downhillCap(plain, "user"), Infinity);
  const s = withSeed("dh-plain1", () => resolveRound(plain, bid(9), bid(3)));
  assert.equal(s.reveal?.userBid, 9);
  assert.equal(s.downhill, undefined);
});
