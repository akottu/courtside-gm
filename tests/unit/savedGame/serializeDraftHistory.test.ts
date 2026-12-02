// A draft's rounds as saved in a game row: serializeDraftHistory
// (src/domain/gameRecord.ts). The mode wrapper (modeRecord historyOf) is
// tested on a played-out draft in saveDraftHistory.test.ts.
// Sad / invalid: n/a, a field-by-field copy of the engine's own history.
import assert from "node:assert/strict";
import { test } from "node:test";
import { serializeDraftHistory } from "@/domain/gameRecord";
import { madeUpPlayer } from "../../helpers/draft";

test("each round is saved with both bids, both passes, the winner, the price and how it was decided", () => {
  const p = madeUpPlayer(88, ["SF"]);
  const saved = serializeDraftHistory([
    {
      player: p,
      userBid: 4,
      cpuBid: 0,
      userPassed: false,
      cpuPassed: true,
      winner: "user",
      amountPaid: 4,
      tie: false,
      coinFlip: false,
      round: 3,
      autoAwarded: false,
    },
    {
      player: p,
      userBid: 2,
      cpuBid: 2,
      userPassed: false,
      cpuPassed: false,
      winner: null,
      amountPaid: 0,
      tie: true,
      coinFlip: false,
      round: 4,
      autoAwarded: false,
    },
    {
      player: p,
      userBid: 2,
      cpuBid: 2,
      userPassed: false,
      cpuPassed: false,
      winner: "cpu",
      amountPaid: 2,
      tie: true,
      coinFlip: true,
      round: 5,
      autoAwarded: false,
    },
    {
      player: p,
      userBid: 0,
      cpuBid: 0,
      userPassed: true,
      cpuPassed: false,
      winner: "cpu",
      amountPaid: 0,
      tie: false,
      coinFlip: false,
      round: 6,
      autoAwarded: true,
    },
  ]);
  assert.deepEqual(saved, [
    {
      round: 3,
      player_id: p.id,
      player_name: p.name,
      user_bid: 4,
      cpu_bid: 0,
      user_passed: false,
      cpu_passed: true,
      winner: "user",
      amount_paid: 4,
      tie: false,
      coin_flip: false,
      auto_awarded: false,
    },
    {
      round: 4,
      player_id: p.id,
      player_name: p.name,
      user_bid: 2,
      cpu_bid: 2,
      user_passed: false,
      cpu_passed: false,
      winner: null,
      amount_paid: 0,
      tie: true,
      coin_flip: false,
      auto_awarded: false,
    },
    {
      round: 5,
      player_id: p.id,
      player_name: p.name,
      user_bid: 2,
      cpu_bid: 2,
      user_passed: false,
      cpu_passed: false,
      winner: "cpu",
      amount_paid: 2,
      tie: true,
      coin_flip: true,
      auto_awarded: false,
    },
    {
      round: 6,
      player_id: p.id,
      player_name: p.name,
      user_bid: 0,
      cpu_bid: 0,
      user_passed: true,
      cpu_passed: false,
      winner: "cpu",
      amount_paid: 0,
      tie: false,
      coin_flip: false,
      auto_awarded: true,
    },
  ]);
});
