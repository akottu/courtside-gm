// Whose turn it is to nominate after a round settles when one side is out of
// money (settle in a Nomination draft, src/domain/draft/draft.ts): a broke side
// never nominates; the side with money puts up every player.
// Invalid input: n/a, the turn is worked out from the draft's own state.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createModeDraft,
  nominate,
  resolveRound,
  settle,
  startNomination,
  type DraftState,
} from "@/domain/draft/draft";
import { drawPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";
import type { Side } from "@/domain/types";
import { bid } from "../../helpers/coreCpu";

/** A Nomination draft where `first` has just put up a player for bids. */
function nominated(seed: string, first: Side): DraftState {
  const s = withSeed(seed, () =>
    startNomination(
      createModeDraft({ category: "all-decades", pool: drawPool("all-decades"), difficulty: "starter" }),
      first,
    ),
  );
  return nominate(s, first, s.queue[0].id);
}

// ── Happy ────────────────────────────────────────────────────────────

test("after the CPU nominates and the user spends his last dollar, the CPU nominates again", () => {
  const s0 = { ...nominated("nom-oom-user", "cpu"), userBudget: 25 };
  const s = settle(resolveRound(s0, bid(25), bid(3)));
  assert.equal(s.userBudget, 0);
  assert.equal(s.phase, "nominating");
  assert.equal(s.nomination!.next, "cpu");
});

test("after the user nominates and the CPU spends its last dollar, the user nominates again", () => {
  const s0 = { ...nominated("nom-oom-cpu", "user"), cpuBudget: 25 };
  const s = settle(resolveRound(s0, bid(3), bid(25)));
  assert.equal(s.cpuBudget, 0);
  assert.equal(s.nomination!.next, "user");
});

test("after the user nominates and spends his last dollar, it's the CPU's turn as usual", () => {
  const s0 = { ...nominated("nom-oom-own-turn", "user"), userBudget: 25 };
  const s = settle(resolveRound(s0, bid(25), bid(3)));
  assert.equal(s.userBudget, 0);
  assert.equal(s.nomination!.next, "cpu");
});

// ── Sad ──────────────────────────────────────────────────────────────

test("with money on both sides the turn passes to the other side as usual", () => {
  const s = settle(resolveRound(nominated("nom-oom-normal", "cpu"), bid(5), bid(3)));
  assert.equal(s.nomination!.next, "user");
});
