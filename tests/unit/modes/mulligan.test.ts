// Mulligan (src/domain/modes/mulligan.ts, the engine in src/domain/draft/draft.ts):
// lose a player you bid on and you can call your one mulligan: the sale's off, the
// winner gets the money back, and he goes straight back up. Nobody can redo him twice.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createModeDraft,
  decideSteal,
  flipPerspective,
  mulliganOfferAfter,
  resolveRound,
  settle,
  type DraftState,
} from "@/domain/draft/draft";
import { freshMulligans, MULLIGAN_COUNT } from "@/domain/modes/mulligan";
import { drawPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";
import type { Side } from "@/domain/types";

/** A fresh Mulligan draft against the CPU, `humans` deciding for themselves. */
function mulliganDraft(seed: string, humans: Side[] = ["user"]): DraftState {
  return withSeed(seed, () => ({
    ...createModeDraft({ category: "hall-of-fame", pool: drawPool("hall-of-fame"), difficulty: "starter" }),
    mulligan: freshMulligans(),
    humans,
  }));
}

const bid = (amount: number) => ({ passed: false, amount }) as const;
const pass = { passed: true } as const;

/** The CPU outbids the user on the first player ($6 to $3), and the reveal plays out. */
function userLoses(seed: string): DraftState {
  const s = mulliganDraft(seed);
  return settle(resolveRound(s, bid(3), bid(6)));
}

// ── Happy ───────────────────────────────────────────────────────────

test("losing a player you bid on offers you your mulligan, with both first bids", () => {
  const s = userLoses("mull-offer");
  assert.equal(s.phase, "stealing");
  assert.equal(s.pendingSide, "user");
  assert.deepEqual(s.mulligan!.offer!.first, { user: 3, cpu: 6 });
  assert.equal(s.mulligan!.offer!.paid, 6);
});

test("calling it cancels the sale: he's off the CPU's roster, it gets its $6 back, and he's straight back up", () => {
  const s = userLoses("mull-call");
  const player = s.mulligan!.offer!.player;
  const cpuMoney = s.cpuBudget;

  const next = decideSteal(s, "user", true);

  assert.equal(next.phase, "bidding");
  assert.equal(next.currentPlayer!.id, player.id);
  assert.ok(!next.cpuRoster.some((e) => e?.player.id === player.id));
  assert.equal(next.cpuBudget, cpuMoney + 6);
  assert.equal(next.mulligan!.left.user, MULLIGAN_COUNT - 1);
  assert.deepEqual(next.mulligan!.last, { player, by: "user", first: { user: 3, cpu: 6 } });
  assert.deepEqual(next.history.at(-1)!.mulliganed, { by: "user" });
});

test("the redo is a fresh blind round: outbid them this time and he's yours", () => {
  const redo = decideSteal(userLoses("mull-redo"), "user", true);
  const player = redo.currentPlayer!;

  const after = settle(resolveRound(redo, bid(8), bid(6)));

  assert.ok(after.userRoster.some((e) => e?.player.id === player.id && e.paid === 8));
});

test("letting him go keeps your mulligan and moves on to the next player", () => {
  const s = userLoses("mull-decline");
  const player = s.mulligan!.offer!.player;

  const next = decideSteal(s, "user", false);

  assert.equal(next.mulligan!.left.user, MULLIGAN_COUNT);
  assert.ok(next.cpuRoster.some((e) => e?.player.id === player.id));
  assert.notEqual(next.currentPlayer?.id, player.id);
});

test("seen from the other side, the offer and the first bids swap sides", () => {
  const flipped = flipPerspective(userLoses("mull-flip"));
  assert.equal(flipped.pendingSide, "cpu");
  assert.equal(flipped.mulligan!.offer!.from, "user");
  assert.deepEqual(flipped.mulligan!.offer!.first, { user: 6, cpu: 3 });
});

// ── Sad ─────────────────────────────────────────────────────────────

test("passing on a player gets no mulligan: you didn't want him", () => {
  const s = settle(resolveRound(mulliganDraft("mull-passed"), pass, bid(6)));
  assert.notEqual(s.phase, "stealing");
});

test("a player who's been redone can't be redone again, by either side", () => {
  const redo = decideSteal(userLoses("mull-chain"), "user", true);
  // The user wins him this time; the CPU still has its mulligan but not on him.
  const s = withSeed("mull-chain-2", () => settle(resolveRound(redo, bid(8), bid(6))));
  assert.equal(mulliganOfferAfter({ ...s, phase: "revealing", reveal: s.history.at(-1)! }), null);
  assert.notEqual(s.phase, "stealing");
});

test("with no mulligan left there's no offer", () => {
  const s = mulliganDraft("mull-none");
  const spent = { ...s, mulligan: { ...s.mulligan!, left: { user: 0, cpu: 1 } } };
  assert.notEqual(settle(resolveRound(spent, bid(3), bid(6))).phase, "stealing");
});

// ── Invalid input ───────────────────────────────────────────────────

test("the side that isn't on offer can't decide it: nothing changes", () => {
  const s = userLoses("mull-wrong-side");
  assert.equal(decideSteal(s, "cpu", true), s);
});
