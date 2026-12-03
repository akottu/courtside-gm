/**
 * Action: one move in a round of The Cut under the round's seed
 * (gauntletMoveSeeded, src/domain/pvp/groupGauntlet.ts). The server runs it on
 * the draft it saved (JSON); against CPUs only, the browser runs it too, at
 * once, on its own copy. Both must get the same frames, whatever else has
 * drawn random numbers before.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import type { DraftState } from "@/domain/draft/draft";
import { gauntletMoveSeeded, gauntletRoundDraft } from "@/domain/pvp/groupGauntlet";
import { withSeed } from "@/domain/rng";
import { gauntletDecision } from "../../helpers/pvp";

const SEED = "cut-round-seed";
const opening = () => withSeed(SEED, () => gauntletRoundDraft({ category: "all-decades", difficulty: "starter" }));
/** The draft as the server reads it back from the database. */
const saved = (d: DraftState) => JSON.parse(JSON.stringify(d)) as DraftState;

// ── Happy path ────────────────────────────────────────────────────────────────

test("a whole round, move by move: the browser's draft and the server's saved copy give the same frames", () => {
  let browser = opening();
  let server = saved(browser);
  let moves = 0;
  for (; moves < 300 && browser.phase !== "done"; moves++) {
    const m = withSeed(`${SEED}:decide:${moves}`, () => gauntletDecision(browser, "starter"));
    const mine = gauntletMoveSeeded(SEED, browser, m);
    const theirs = gauntletMoveSeeded(SEED, server, m);
    assert.deepEqual(mine, theirs, `move ${moves}`);
    browser = mine.at(-1)!;
    server = saved(theirs.at(-1)!);
  }
  assert.equal(browser.phase, "done", "the round finishes");
  assert.ok(moves > 10, `starting state: a round of several moves (${moves})`);
});

test("a whole round's frames don't depend on the seed or the random numbers around each move", () => {
  /** Every frame of a round, each move made through `around`. */
  const round = (around: (move: () => DraftState[]) => DraftState[]) => {
    let d = opening();
    const frames: DraftState[][] = [];
    for (let i = 0; i < 300 && d.phase !== "done"; i++) {
      const m = withSeed(`${SEED}:decide:${i}`, () => gauntletDecision(d, "starter"));
      const state = d;
      frames.push(around(() => gauntletMoveSeeded(SEED, state, m)));
      d = frames.at(-1)!.at(-1)!;
    }
    return frames;
  };
  const plain = round((move) => move());
  const inOther = round((move) =>
    withSeed("somebody-elses-seed", () => {
      Math.random();
      return move();
    }),
  );
  assert.deepEqual(inOther, plain);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("a slot move while the draft is bidding is refused", () => {
  const d = opening();
  assert.equal(d.phase, "bidding");
  assert.throws(() => gauntletMoveSeeded(SEED, d, { slot: 0 }), /slot/i);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("a bid that isn't a whole number from $0 to the budget is refused", () => {
  const d = opening();
  for (const bid of [-1, 1.5, d.userBudget + 1, Number.NaN])
    assert.throws(() => gauntletMoveSeeded(SEED, d, { bid }), /whole number/, String(bid));
});
