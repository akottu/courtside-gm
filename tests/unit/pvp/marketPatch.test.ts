// Stock Market in a head-to-head match (afterBidPatch in src/domain/pvp/pvpEngine.ts):
// a sale moves the market on the match's own seed, so both GMs see the same moves.
import assert from "node:assert/strict";
import { test } from "node:test";
import { afterBidPatch } from "@/domain/pvp/pvpEngine";
import { MARKET_MOVERS } from "@/domain/modes/stockMarket";
import { modeMatch } from "../../helpers/corePvp";

// ── Happy ───────────────────────────────────────────────────────────

test("a head-to-head match opens a market, and a sale moves it the same way every time", () => {
  const m = modeMatch("sm-h2h", "stock-market");
  assert.ok(m.state!.market, "the market is open");
  const a = afterBidPatch(m, { passed: false, amount: 5 }, { passed: false, amount: 3 });
  const b = afterBidPatch(m, { passed: false, amount: 5 }, { passed: false, amount: 3 });
  assert.equal(a.state!.market!.ticks.length, MARKET_MOVERS);
  assert.deepEqual(a.state!.market!.ticks, b.state!.market!.ticks);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("both GMs pass: no sale, no move", () => {
  const m = modeMatch("sm-h2h-pass", "stock-market");
  const p = afterBidPatch(m, { passed: true }, { passed: true });
  assert.deepEqual(p.state!.market!.ticks, []);
});
