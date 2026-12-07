// What the CPU side bids on the player up now: cpuActionFor (src/domain/draft/draft.ts).
// Every CPU bid in a one-on-one game passes through it (the CPU game, the
// match server's CPU seat, bots, the falling-price page). It asks the brain
// (cpuBrain brainBid, tests/unit/cpu/brainBid.test.ts) and then, in X-Factor,
// leans the bid on the player's trait: a buff is worth up to 20% more, a nerf
// up to 30% less, never more than the CPU has. It never bids more than one
// over what the other side can bid (mostToWin): that already wins outright.
import assert from "node:assert/strict";
import { test } from "node:test";
import { brainBid } from "@/domain/cpu/cpuBrain";
import { cpuActionFor, mostToWin, type BidAction, type DraftState } from "@/domain/draft/draft";
import { freshDraft } from "../../helpers/coreCpu";

/** An X-Factor draft where the CPU's brain gives an answer `want` accepts (the first of 60 seeded draws). */
function xfactorSpot(want: (a: BidAction) => boolean, traitId = "hot-hand", chance = 50): DraftState {
  for (let k = 0; k < 60; k++) {
    const base = freshDraft(`caf:${k}`, { difficulty: "rookie" });
    const s: DraftState = { ...base, xfactor: { traits: { [base.currentPlayer!.id]: { id: traitId, chance } } } };
    if (want(brainBid(s, "rookie"))) return s;
  }
  throw new Error("no spot found");
}
const amountOf = (a: BidAction) => (a.passed ? -1 : a.amount);

// ── Happy ───────────────────────────────────────────────────────────

test("without X-Factor the CPU bids exactly what its brain decides, at the draft's own level", () => {
  // The first of 20 seeded spots where the two levels bid differently.
  const spots = Array.from({ length: 20 }, (_, k) => freshDraft(`caf-plain:${k}`, { difficulty: "rookie" }));
  const s = spots.find((x) => JSON.stringify(brainBid(x, "rookie")) !== JSON.stringify(brainBid(x, "starter")));
  assert.ok(s, "a spot where the two levels differ");
  assert.deepEqual(cpuActionFor(s), brainBid(s, "rookie"));
  assert.deepEqual(cpuActionFor(s, "starter"), brainBid(s, "starter"));
});

test("a 50% buff (Hot Hand) makes the CPU bid 20% more on that player", () => {
  const s = xfactorSpot((a) => !a.passed && a.amount >= 10 && a.amount <= 18);
  const brain = amountOf(brainBid(s, "rookie"));
  assert.deepEqual(cpuActionFor(s), { passed: false, amount: Math.round(brain * 1.2) });
});

test("a 50% nerf (Crashing Out) makes the CPU bid 30% less on that player", () => {
  const s = xfactorSpot((a) => !a.passed && a.amount >= 10, "crashing-out");
  const brain = amountOf(brainBid(s, "rookie"));
  assert.deepEqual(cpuActionFor(s), { passed: false, amount: Math.round(brain * 0.7) });
});

test("against a side with $3 left the CPU never bids past $4, the bid that wins outright, though its brain would", () => {
  let capped = 0;
  for (let k = 0; k < 40; k++) {
    const s: DraftState = { ...freshDraft(`caf-cap:${k}`, { difficulty: "rookie" }), userBudget: 3 };
    const brain = amountOf(brainBid(s, "rookie"));
    const a = cpuActionFor(s);
    if (brain > 4) {
      capped++;
      assert.deepEqual(a, { passed: false, amount: 4 }, `spot ${k}`);
    } else assert.deepEqual(a, brainBid(s, "rookie"), `spot ${k}`);
  }
  assert.ok(capped > 0, "the brain went past $4 somewhere");
});

test("in Downhill the cap is one over the other side's own cap, not its money", () => {
  for (let k = 0; k < 40; k++) {
    const base = freshDraft(`caf-downhill:${k}`, { difficulty: "rookie" });
    const s: DraftState = { ...base, downhill: { user: 3, cpu: null } };
    const a = cpuActionFor(s);
    if (!a.passed) assert.ok(a.amount <= 3, `spot ${k}: $${a.amount} against a side that can bid at most $2`);
  }
  assert.equal(mostToWin({ ...freshDraft("caf-downhill-cap"), downhill: { user: 3, cpu: null } }), 3);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("against a side with no money left the CPU bids $0, which takes the player", () => {
  for (let k = 0; k < 10; k++) {
    const s: DraftState = { ...freshDraft(`caf-broke:${k}`, { difficulty: "rookie" }), userBudget: 0 };
    const a = cpuActionFor(s);
    if (!a.passed) assert.deepEqual(a, { passed: false, amount: 0 }, `spot ${k}`);
  }
});

test("a buff never takes the bid past what the CPU has left", () => {
  const s = xfactorSpot((a) => !a.passed && a.amount >= 22);
  assert.ok(Math.round(amountOf(brainBid(s, "rookie")) * 1.2) > s.cpuBudget, "the buff would overshoot");
  assert.deepEqual(cpuActionFor(s), { passed: false, amount: s.cpuBudget });
});

test("a pass stays a pass whatever the player's trait", () => {
  const s = xfactorSpot((a) => a.passed);
  assert.deepEqual(cpuActionFor(s), { passed: true });
});

test("a trait on another player doesn't change the bid on this one", () => {
  const s0 = xfactorSpot((a) => !a.passed && a.amount >= 10);
  const s = { ...s0, xfactor: { traits: { [s0.queue[0].id]: { id: "hot-hand", chance: 50 } } } };
  assert.deepEqual(cpuActionFor(s), brainBid(s, "rookie"));
});

test("with nobody up for bid the CPU passes", () => {
  assert.deepEqual(cpuActionFor({ ...freshDraft("caf-none"), currentPlayer: null }), { passed: true });
});

// ── Invalid input ───────────────────────────────────────────────────

test("a trait id the game doesn't know is neither buff nor nerf: the bid is unchanged", () => {
  const s = xfactorSpot((a) => !a.passed && a.amount >= 10, "no-such-trait");
  assert.deepEqual(cpuActionFor(s), brainBid(s, "rookie"));
});
