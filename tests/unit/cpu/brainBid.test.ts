// The CPU's bid in every one-on-one mode: brainBid (src/domain/cpu/cpuBrain.ts),
// reached through draft.ts cpuActionFor (tested in tests/unit/draft/cpuActionFor.test.ts).
// Invalid input: the state is the draft engine's own; the one thing from
// outside is the level, and a missing or old level id is covered below.
import assert from "node:assert/strict";
import { test } from "node:test";
import { CPU_TIER_IDS } from "@/domain/cpu/cpu";
import { brainBid } from "@/domain/cpu/cpuBrain";
import type { BidAction, DraftState } from "@/domain/draft/draft";
import { random, withSeed } from "@/domain/rng";
import { freshDraft, midDraft, won } from "../../helpers/coreCpu";

const amountOf = (a: BidAction) => (a.passed ? 0 : a.amount);

function assertLegal(a: BidAction, s: DraftState, context: string) {
  if (a.passed) return;
  assert.ok(Number.isInteger(a.amount), `whole dollars: ${context} → ${a.amount}`);
  assert.ok(a.amount >= 0 && a.amount <= s.cpuBudget, `$0 to $${s.cpuBudget}: ${context} → ${a.amount}`);
}

// ── Happy ───────────────────────────────────────────────────────────

test("in varied spots across modes every level's bid is whole dollars, from $0 to what the CPU has", () => {
  const spots: [string, DraftState][] = [
    ["standard, 3 rounds in", midDraft("bb-legal-1", 3)],
    ["standard, 6 rounds in", midDraft("bb-legal-2", 6)],
    ["sunk cost", { ...midDraft("bb-legal-3", 2), allPay: true }],
    ["second price", { ...midDraft("bb-legal-4", 4), secondPrice: true }],
    ["deficit", freshDraft("bb-legal-5", { cpuBudget: 12, economyBudget: 25, mode: "deficit" })],
  ];
  for (const [name, s] of spots) {
    assert.equal(s.phase, "bidding", `${name} is mid-draft`);
    for (const tier of CPU_TIER_IDS) assertLegal(brainBid(s, tier), s, `${tier}, ${name}, CPU $${s.cpuBudget}`);
  }
});

test("a Rookie puts more into the first player up than a Legend does, on average over the same drafts", () => {
  // The Rookie's beginner habit (rush): big on whoever comes first, little left later.
  const drafts = Array.from({ length: 10 }, (_, k) => freshDraft(`bb-first:${k}`));
  const mean = (tier: "rookie" | "legend") => drafts.reduce((t, s) => t + amountOf(brainBid(s, tier)), 0) / 10;
  const rookie = mean("rookie");
  const legend = mean("legend");
  assert.ok(rookie > legend + 4, `Rookie $${rookie.toFixed(1)} vs Legend $${legend.toFixed(1)}`);
});

test("the same moment always gets the same bid, and thinking draws nothing from the game's seeded streams", () => {
  const s = freshDraft("bb-det");
  // The streams the real draft draws from next: slot tie-breaks and coin flips.
  const streams = s.pool.flatMap((p) => [`slot:${p.positions.join("/")}`, `flip:${p.id}`]);
  const draws = () => streams.map((name) => random(name));
  const alone = withSeed("bb-outer", draws);
  const withThinking = withSeed("bb-outer", () => {
    const bids = [brainBid(s, "legend"), brainBid(s, "rookie")];
    return { draws: draws(), bids };
  });
  assert.deepEqual(withThinking.draws, alone);
  assert.deepEqual(withThinking.bids, [brainBid(s, "legend"), brainBid(s, "rookie")]);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a broke CPU bids $0 at every level instead of passing", () => {
  const s = { ...freshDraft("bb-broke"), cpuBudget: 0 };
  for (const tier of CPU_TIER_IDS) assert.deepEqual(brainBid(s, tier), { passed: false, amount: 0 }, tier);
});

test("with nobody up for bid every level passes", () => {
  const s = { ...freshDraft("bb-none"), currentPlayer: null };
  for (const tier of CPU_TIER_IDS) assert.deepEqual(brainBid(s, tier), { passed: true }, tier);
});

test("the levels that don't look ahead (Rookie, Pro) pass when the CPU's roster has no open slot", () => {
  const s0 = freshDraft("bb-full");
  const s = { ...s0, cpuRoster: s0.queue.slice(0, 5).map((p) => won(p)) };
  for (const tier of ["rookie", "pro"] as const) assert.deepEqual(brainBid(s, tier), { passed: true }, tier);
});

test("a Legend never bids more than $1 over everything the user has left", () => {
  for (let k = 0; k < 8; k++) {
    const s = { ...freshDraft(`bb-poor:${k}`), userBudget: 3 };
    const a = brainBid(s, "legend");
    assert.ok(amountOf(a) <= 4, `draft ${k}: bid $${amountOf(a)} against a user with $3`);
  }
});

test("in Downhill no level bids above its ceiling (one under its last bid)", () => {
  const s = { ...freshDraft("bb-downhill"), downhill: { user: null, cpu: 5 } };
  for (const tier of CPU_TIER_IDS) {
    const a = brainBid(s, tier);
    assert.ok(amountOf(a) <= 4, `${tier} bid $${amountOf(a)} under a $5 ceiling`);
  }
});

// ── Invalid input ───────────────────────────────────────────────────

test("no level given plays as a Starter, and an old level id plays as the level it maps to", () => {
  const s = freshDraft("bb-level");
  assert.deepEqual(brainBid(s), brainBid(s, "starter"));
  assert.deepEqual(brainBid(s, "hard"), brainBid(s, "superstar"));
});
