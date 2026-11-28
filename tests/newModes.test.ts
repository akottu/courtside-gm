import assert from "node:assert/strict";
import { test } from "node:test";
import { createModeDraft, resolveRound, settle, type DraftState } from "@/domain/draft/draft";
import { drawPool } from "@/domain/players/pools";
import { setSeed } from "@/domain/rng";

const seeded = <T>(seed: string, fn: () => T): T => {
  setSeed(seed);
  try {
    return fn();
  } finally {
    setSeed(null);
  }
};

const secondPrice = (): DraftState =>
  seeded("sp", () => ({
    ...createModeDraft({ category: "modern-day", pool: drawPool("modern-day"), difficulty: "starter" }),
    secondPrice: true,
  }));

test("Second Price: the winner pays the runner-up's bid", () => {
  const s = seeded("sp1", () =>
    resolveRound(secondPrice(), { passed: false, amount: 9 }, { passed: false, amount: 4 }),
  );
  assert.equal(s.reveal?.winner, "user");
  assert.equal(s.reveal?.amountPaid, 4);
  assert.equal(s.userBudget, 25 - 4);
  assert.equal(s.cpuBudget, 25);
});

test("Second Price: beating a pass costs $1, and $0 on a $0 bid", () => {
  const a = seeded("sp2", () => resolveRound(secondPrice(), { passed: true }, { passed: false, amount: 7 }));
  assert.equal(a.reveal?.winner, "cpu");
  assert.equal(a.reveal?.amountPaid, 1);
  assert.equal(a.cpuBudget, 24);
  const b = seeded("sp3", () => resolveRound(secondPrice(), { passed: false, amount: 0 }, { passed: true }));
  assert.equal(b.reveal?.amountPaid, 0);
});

test("Second Price: a tie still goes to the back of the line", () => {
  const s = seeded("sp4", () =>
    resolveRound(secondPrice(), { passed: false, amount: 5 }, { passed: false, amount: 5 }),
  );
  assert.equal(s.reveal?.winner, null);
  assert.equal(s.reveal?.tie, true);
});

test("Without the flag, the winner pays their own bid", () => {
  const plain = seeded("sp5", () =>
    createModeDraft({ category: "modern-day", pool: drawPool("modern-day"), difficulty: "starter" }),
  );
  const s = seeded("sp6", () => resolveRound(plain, { passed: false, amount: 9 }, { passed: false, amount: 4 }));
  assert.equal(s.reveal?.amountPaid, 9);
});

test("Package Deal: six pairs, three a side, and six become the best five", async () => {
  const { createPackageDraft, expandPackageRoster, pairOf } = await import("@/domain/modes/packageDeal");
  const { settle, submitUserAction } = await import("@/domain/draft/draft");
  let s = seeded("pd", () => createPackageDraft("modern-day", "starter"));
  assert.equal(s.pool.length, 6);
  assert.equal(s.userRoster.length, 3);
  assert.ok(pairOf(s, s.currentPlayer!.id));
  s = seeded("pd-run", () => {
    let d = s;
    for (let i = 0; i < 40 && d.phase !== "done"; i++) {
      d = settle(submitUserAction(d, { passed: false, amount: d.userBudget > 3 ? 4 : 0 }));
    }
    return d;
  });
  assert.equal(s.phase, "done");
  for (const roster of [s.userRoster, s.cpuRoster]) {
    const { roster: five, cut } = expandPackageRoster(s, roster);
    assert.equal(five.filter(Boolean).length, 5);
    assert.ok(cut);
    const ids = new Set(five.map((e) => e!.player.id));
    assert.ok(!ids.has(cut!.player.id));
  }
});

test("Daily poll: two different modes a day; the bots vote once each and end exactly 5-5", async () => {
  const { pollFor, botVotes, botCounts, shownCounts } = await import("@/domain/progression/dailyPoll");
  for (let d = 1; d <= 28; d++) {
    const day = `2026-12-${String(d).padStart(2, "0")}`;
    const [a, b] = pollFor(day).options;
    assert.notEqual(a, b);
    assert.equal(botVotes(), 10);
    assert.deepEqual(botCounts(day, 0), [0, 0]);
    let prev: [number, number] = [0, 0];
    for (let t = 0; t <= 1.0001; t += 0.01) {
      const now = botCounts(day, Math.min(1, t));
      assert.ok(now[0] >= prev[0] && now[1] >= prev[1], `${day} never goes down`);
      prev = now;
    }
    const [x, y] = shownCounts(day, [0, 0], 1);
    assert.equal(x, y);
    assert.equal(x + y, botVotes());
    // People's votes aren't evened out: they decide the split.
    assert.deepEqual(shownCounts(day, [0, 2], 1), [5, 7]);
  }
  assert.deepEqual(pollFor("2026-12-01"), pollFor("2026-12-01"));
});

test("Downhill: each real bid caps the next one; $0 and passes don't count", async () => {
  const { downhillCap } = await import("@/domain/draft/draft");
  let s: DraftState = seeded("dh", () => ({
    ...createModeDraft({ category: "modern-day", pool: drawPool("modern-day"), difficulty: "starter" }),
    downhill: { user: null, cpu: null },
  }));
  assert.equal(downhillCap(s, "user"), Infinity);
  s = seeded("dh1", () => resolveRound(s, { passed: false, amount: 6 }, { passed: false, amount: 3 }));
  assert.equal(downhillCap(s, "user"), 5);
  assert.equal(downhillCap(s, "cpu"), 2);
  // Over the cap is held to the cap.
  const before = s;
  s = seeded("dh2", () => resolveRound(settle(s), { passed: false, amount: 9 }, { passed: true }));
  assert.equal(s.reveal?.userBid, 5);
  assert.equal(downhillCap(s, "user"), 4);
  // A pass and a $0 bid leave it alone.
  s = seeded("dh3", () => resolveRound(settle(s), { passed: true }, { passed: false, amount: 0 }));
  assert.equal(downhillCap(s, "user"), 4);
  assert.equal(downhillCap(s, "cpu"), 2);
  assert.ok(before);
});

test("CPU arena: every arena mode plays a full CPU-vs-CPU draft", async () => {
  const { ARENA_MODES, duel } = await import("@/domain/cpu/cpuArena");
  for (const mode of ARENA_MODES) {
    const p = duel(mode, "legend", "rookie", `smoke:${mode}`);
    assert.ok(p > 0 && p < 1, `${mode} gave ${p}`);
  }
});
