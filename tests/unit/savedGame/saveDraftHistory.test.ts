// Saving a mode game's draft history (historyOf, src/domain/modes/modeRecord.ts):
// the same rounds, in the same shape, as the standard game saves.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createDraft } from "@/domain/draft/draft";
import { historyOf } from "@/domain/modes/modeRecord";
import { withSeed } from "@/domain/rng";
import { PLAYERS, playOut } from "../../helpers/savedGame";

test("a mode's draft history is saved round for round, each field taken from that round", () => {
  const s = withSeed("hist-5", () => playOut(createDraft("hall-of-fame", PLAYERS)));
  // Starting state: a history with passes, a tie and free transfers, so a swapped field shows.
  assert.ok(
    s.history.some((h) => h.userPassed) && s.history.some((h) => h.tie) && s.history.some((h) => h.autoAwarded),
    "fixture: a pass, a tie and a free transfer",
  );

  const saved = historyOf(s.history);

  assert.equal(saved.length, s.history.length);
  saved.forEach((r, i) => {
    const h = s.history[i];
    assert.deepEqual(
      r,
      {
        round: h.round,
        player_id: h.player.id,
        player_name: h.player.name,
        user_bid: h.userBid,
        cpu_bid: h.cpuBid,
        user_passed: h.userPassed,
        cpu_passed: h.cpuPassed,
        winner: h.winner,
        amount_paid: h.amountPaid,
        tie: h.tie,
        coin_flip: h.coinFlip,
        auto_awarded: h.autoAwarded,
      },
      `round ${i + 1}`,
    );
  });
});

test("a draft with no rounds saves an empty history", () => {
  assert.deepEqual(historyOf([]), []);
});
