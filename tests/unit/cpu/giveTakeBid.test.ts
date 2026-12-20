// The CPU in Give and Take (src/domain/cpu/giveTakeBrain): it bids on a pair's swing, its share of the pairs left,
// never more than it takes to win, everything useful on the last pair, and the stronger levels beat the weaker.
import assert from "node:assert/strict";
import { test } from "node:test";
import { cpuActionFor, settle, resolveRound, type DraftState } from "@/domain/draft/draft";
import { createGiveTakeDraft, giveTakePairOf, type GiveTakePair } from "@/domain/modes/giveAndTake";
import { giveTakeBid, giveTakeMostToWin, pairSwing } from "@/domain/cpu/giveTakeBrain";
import { brainSkill, skillAt } from "@/domain/cpu/cpuBrain";
import { matchup } from "@/domain/cpu/cpuArena";
import { withSeed } from "@/domain/rng";
import { DEFAULT_POOL, type Player } from "@/domain/types";

const fresh = (seed: string) => withSeed(seed, () => createGiveTakeDraft(DEFAULT_POOL, "legend"));
const amount = (a: ReturnType<typeof giveTakeBid>) => (a.passed ? 0 : a.amount);

/** The draft with the pair up now replaced: its better and worse player rated as given. */
function withPairUp(d: DraftState, better: number, worse: number): DraftState {
  const pair = giveTakePairOf(d, d.currentPlayer!.id)!;
  const rated = (p: Player, rating: number) => ({ ...p, rating });
  const next: GiveTakePair = { ...pair, better: rated(pair.better, better), worse: rated(pair.worse, worse) };
  return { ...d, giveTake: { pairs: { ...d.giveTake!.pairs, [pair.id]: next } } };
}

// ── Happy ───────────────────────────────────────────────────────────

test("a Legend bids more on a pair with a big gap than on the same pair with a small one", () => {
  const d = fresh("gtb-gap");
  const big = amount(giveTakeBid(withPairUp(d, 95, 75), "legend"));
  const small = amount(giveTakeBid(withPairUp(d, 85, 82), "legend"));
  assert.ok(big > small, `big gap $${big} vs small gap $${small}`);
});

test("on the last pair the CPU spends what it takes to win: the other side's money if it has more, else one more", () => {
  let d = fresh("gtb-last");
  for (let i = 0; i < 4; i++)
    d = settle(withSeed(`r${i}`, () => resolveRound(d, { passed: false, amount: 1 }, { passed: false, amount: 2 })));
  assert.equal(d.queue.length, 0, "starting state: the C pair is the last one up");
  d = withPairUp(d, 90, 80);
  // The CPU spent $8 and has $17; the user spent nothing and has $25: it can't win, so it goes all in.
  assert.equal(amount(giveTakeBid(d, "legend")), Math.min(d.cpuBudget, giveTakeMostToWin(d)));
  assert.equal(giveTakeMostToWin({ userBudget: 10, cpuBudget: 17 }), 10, "ties go to more money: matching is enough");
  assert.equal(giveTakeMostToWin({ userBudget: 17, cpuBudget: 10 }), 18);
});

test("the CPU is wired in: cpuActionFor bids Give and Take's way on a Give and Take draft", () => {
  const d = fresh("gtb-wired");
  assert.deepEqual(cpuActionFor(d, "legend"), giveTakeBid(d, "legend"));
});

test("stronger levels beat weaker ones over many drafts (Legend over Rookie)", () => {
  const p = matchup("give-and-take", "legend", "rookie", 30, "gtb-arena");
  assert.ok(p > 0.55, `Legend's chance against a Rookie: ${p.toFixed(2)}`);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("an even pair (no gap) isn't worth money: $0", () => {
  const d = fresh("gtb-even");
  assert.equal(amount(giveTakeBid(withPairUp(d, 88, 88), "legend")), 0);
});

test("a CPU with no money bids $0", () => {
  const d = { ...fresh("gtb-broke"), cpuBudget: 0 };
  assert.deepEqual(giveTakeBid(d, "rookie"), { passed: false, amount: 0 });
});

// ── Invalid ─────────────────────────────────────────────────────────

test("every level's bid is a whole number within its money and what it takes to win", () => {
  for (const tier of ["rookie", "pro", "starter", "all-star", "superstar", "hall-of-fame", "legend"] as const) {
    for (let i = 0; i < 6; i++) {
      const d = fresh(`gtb-range-${tier}-${i}`);
      const a = amount(giveTakeBid(d, tier));
      assert.ok(Number.isInteger(a) && a >= 0 && a <= Math.min(d.cpuBudget, giveTakeMostToWin(d)), `${tier}: $${a}`);
    }
  }
});

test("with no pair up (between rounds), the CPU passes", () => {
  const d = { ...fresh("gtb-none"), currentPlayer: null };
  assert.deepEqual(giveTakeBid(d, "legend"), { passed: true });
});

test("a pair's swing is a fifth of its gap for each side, and a sharp CPU adds what the better player does for chemistry", () => {
  const d = fresh("gtb-swing");
  const dealt = giveTakePairOf(d, d.currentPlayer!.id)!;
  // The other player of the pair is from no team anyone else is on.
  const pair = { ...dealt, worse: { ...dealt.worse, teams: ["Nowhere"] } };
  const plain = pairSwing(d, pair, (p) => p.rating, false);
  assert.ok(Math.abs(plain - (2 * (pair.better.rating - pair.worse.rating)) / 5) < 1e-9);
  // The CPU already has a teammate of the better player (same first team) at C: his chemistry counts.
  const mate: Player = { ...pair.worse, id: 1_000_001, teams: [pair.better.teams[0]], positions: ["C"] };
  const withMate = {
    ...d,
    cpuRoster: d.cpuRoster.map((e, i) => (i === 4 ? { player: mate, paid: 0, userBid: 0, cpuBid: 0 } : e)),
  };
  assert.ok(pairSwing(withMate, pair, (p) => p.rating, true) > plain, "the teammate makes the better one worth more");
  assert.equal(
    pairSwing(withMate, pair, (p) => p.rating, false),
    plain,
    "a CPU that doesn't look sees the plain gap",
  );
  assert.equal(
    pairSwing(d, { ...pair, worse: pair.better }, (p) => p.rating, false),
    0,
    "an even pair swings nothing",
  );
});

test("each level's skill in a mode is its place on the ladder (no mode tuning for Give and Take)", () => {
  assert.deepEqual(brainSkill("give-and-take", "legend"), skillAt(1));
  assert.deepEqual(brainSkill("give-and-take", "rookie"), skillAt(0));
});
