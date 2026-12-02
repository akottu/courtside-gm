// The masked copy of a head-to-head Mystery draft that players are sent
// (redactState, src/domain/modes/mystery.ts; used by src/server/matchServer.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveRound, settle } from "@/domain/draft/draft";
import { redactState } from "@/domain/modes/mystery";
import { withSeed } from "@/domain/rng";
import { entry, mysteryDraft } from "../../helpers/cpu";

/** A Mystery draft one round in: someone won the first player, the next is up. */
const oneRoundIn = (seed: string) =>
  withSeed(`${seed}:r`, () =>
    settle(resolveRound(mysteryDraft(seed), { passed: false, amount: 6 }, { passed: false, amount: 2 })),
  );

// ── Happy ───────────────────────────────────────────────────────────

test("the masked copy hides the player up, everyone still to come and the pool list", () => {
  const played = oneRoundIn("redact-hide");
  const masked = redactState(played);
  const hidden = [masked.currentPlayer!, ...masked.queue, ...masked.pool];
  for (const p of hidden) {
    assert.equal(p.name, "Mystery Player");
    assert.equal(p.rating, 0);
    assert.deepEqual(p.positions, []);
    assert.deepEqual(p.teams, []);
    assert.equal(p.era, "");
    assert.equal(p.number, 0);
    assert.ok(p.id < 0, "masked ids can't be looked up");
  }
  assert.equal(new Set(hidden.map((p) => p.id)).size, hidden.length, "masked ids are distinct");
  assert.equal(masked.queue.length, played.queue.length);
  assert.equal(masked.pool.length, played.pool.length);
});

test("the masked copy keeps the rosters, budgets and history everyone has already seen", () => {
  const round = oneRoundIn("redact-keep");
  // Both sides hold a player already (one won in the round, plus one placed on each roster).
  const [a, b] = round.pool.filter((p) => !round.history.some((h) => h.player.id === p.id));
  const played = {
    ...round,
    userRoster: [entry(a, 4), ...round.userRoster.slice(1)],
    cpuRoster: [entry(b, 3), ...round.cpuRoster.slice(1)],
  };
  const masked = redactState(played);
  assert.ok(played.history.length > 0, "a round was played");
  assert.deepEqual(masked.userRoster, played.userRoster);
  assert.deepEqual(masked.cpuRoster, played.cpuRoster);
  assert.deepEqual(masked.history, played.history);
  assert.equal(masked.userBudget, played.userBudget);
  assert.equal(masked.cpuBudget, played.cpuBudget);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("with no player up for bid, the masked copy has no player up either", () => {
  const played = oneRoundIn("redact-none");
  assert.equal(redactState({ ...played, currentPlayer: null }).currentPlayer, null);
});

// Invalid input: not applicable. The input is a DraftState the server built itself.
