// Stock Market (src/domain/modes/stockMarket.ts, moved by resolveRound in src/domain/draft/draft.ts):
// after every sale two players on the board move 1-4 points, two times in three the way their
// arrow points; every copy of a player carries his rating now; the series plays the close.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createModeDraft, resolveRound, settle, type DraftState } from "@/domain/draft/draft";
import {
  boughtAt,
  expectedClose,
  marketAfterSale,
  marketView,
  MARKET_MOVERS,
  MARKET_MOVE_MAX,
  MARKET_MOVE_MIN,
  MARKET_TREND_HIT,
  ratingByRound,
  ratingPath,
  withMarket,
} from "@/domain/modes/stockMarket";
import { drawPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";

function marketDraft(seed: string): DraftState {
  return withSeed(seed, () =>
    withMarket(createModeDraft({ category: "hall-of-fame", pool: drawPool("hall-of-fame"), difficulty: "starter" })),
  );
}

/** Every copy of each player in the draft (board, rosters, the player up) with his rating. */
function copies(s: DraftState): [number, number][] {
  return [
    ...s.pool,
    ...s.queue,
    ...(s.currentPlayer ? [s.currentPlayer] : []),
    ...[...s.userRoster, ...s.cpuRoster].flatMap((e) => (e ? [e.player] : [])),
  ].map((p) => [p.id, p.rating]);
}

// ── Happy ───────────────────────────────────────────────────────────

test("the market opens on the board's ratings, with an arrow for everyone", () => {
  const s = marketDraft("sm-open");
  for (const p of s.pool) {
    assert.equal(s.market!.open[p.id], p.rating);
    assert.ok([1, -1].includes(s.market!.trend[p.id]));
  }
  assert.deepEqual(s.market!.ticks, []);
});

test("a sale moves two different players 1-4 points, everywhere they appear, on the ticker", () => {
  const s = marketDraft("sm-sale");
  const sold = withSeed("sm-sale-r", () => settle(resolveRound(s, { passed: false, amount: 5 }, { passed: true })));

  const ticks = sold.market!.ticks;
  assert.equal(ticks.length, MARKET_MOVERS);
  assert.notEqual(ticks[0].playerId, ticks[1].playerId);
  for (const t of ticks) {
    assert.ok(Math.abs(t.delta) >= MARKET_MOVE_MIN && Math.abs(t.delta) <= MARKET_MOVE_MAX, `delta ${t.delta}`);
    for (const [id, r] of copies(sold)) if (id === t.playerId) assert.equal(r, t.rating);
  }
});

test("the history keeps what he was bought at while his rating moves on", () => {
  let s = marketDraft("sm-bought");
  const first = s.currentPlayer!;
  s = withSeed("sm-bought-r", () => settle(resolveRound(s, { passed: false, amount: 5 }, { passed: true })));
  assert.equal(boughtAt(s, "user", first.id), first.rating);
  assert.equal(boughtAt(s, "cpu", first.id), null);
});

test("over many sales, a mover goes the way his arrow pointed about two times in three", () => {
  let hits = 0;
  let moves = 0;
  for (let g = 0; g < 60; g++) {
    let s = marketDraft(`sm-trend-${g}`);
    for (let sale = 0; sale < 5; sale++) {
      const before = s.market!.trend;
      s = withSeed(`sm-trend-${g}-${sale}`, () => marketAfterSale({ ...s, history: [...s.history, s.history[0]] }));
      for (const t of s.market!.ticks.slice(-MARKET_MOVERS)) {
        if (t.delta === 0) continue;
        moves++;
        if (Math.sign(t.delta) === before[t.playerId]) hits++;
      }
    }
  }
  const rate = hits / moves;
  assert.ok(Math.abs(rate - MARKET_TREND_HIT) < 0.08, `followed the arrow ${(rate * 100).toFixed(0)}% of ${moves}`);
});

test("expected close leans the way the arrow points, and the CPU's view prices everyone at it", () => {
  const s = marketDraft("sm-expect");
  for (const p of s.pool) {
    const e = expectedClose(s, p);
    if (s.market!.trend[p.id] === 1) assert.ok(e > p.rating);
    else assert.ok(e < p.rating);
  }
  const view = marketView(s);
  for (const p of view.pool)
    assert.equal(
      p.rating,
      expectedClose(
        s,
        s.pool.find((q) => q.id === p.id)!,
      ),
    );
});

test("a player's path runs from the open through each of his moves", () => {
  let s = marketDraft("sm-path");
  s = withSeed("sm-path-r", () => marketAfterSale({ ...s, history: [] }));
  const t = s.market!.ticks[0];
  assert.deepEqual(ratingPath(s, t.playerId), [s.market!.open[t.playerId], t.rating]);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("no sale, no move: a tie sends him back and the market stays put", () => {
  const s = marketDraft("sm-tie");
  const tied = withSeed("sm-tie-r", () => resolveRound(s, { passed: false, amount: 4 }, { passed: false, amount: 4 }));
  assert.deepEqual(tied.market!.ticks, []);
});

test("with nobody left to sell, the expected close is the rating now", () => {
  const s = { ...marketDraft("sm-close"), queue: [], currentPlayer: null, phase: "done" as const };
  for (const p of s.pool) assert.equal(expectedClose(s, p), p.rating);
});

// ── Invalid input ───────────────────────────────────────────────────

test("a draft without a market is left alone", () => {
  const plain = withSeed("sm-plain", () =>
    createModeDraft({ category: "hall-of-fame", pool: drawPool("hall-of-fame"), difficulty: "starter" }),
  );
  assert.equal(marketAfterSale(plain), plain);
  assert.equal(marketView(plain), plain);
  assert.deepEqual(ratingPath(plain, plain.pool[0].id), []);
});

test("a player's rating by round has a point for every sale, carrying it forward when he didn't move", () => {
  let s = marketDraft("sm-rounds");
  // Two sales (only how many there have been matters to the market).
  const sold = (n: number) => Array(n).fill({}) as DraftState["history"];
  s = withSeed("sm-rounds-1", () => marketAfterSale({ ...s, history: sold(1) }));
  s = withSeed("sm-rounds-2", () => marketAfterSale({ ...s, history: sold(2) }));
  const sales = new Set(s.market!.ticks.map((t) => t.sale)).size;
  assert.equal(sales, 2);
  for (const p of s.pool) {
    const path = ratingByRound(s, p.id);
    assert.equal(path.length, sales + 1);
    assert.equal(path[0], s.market!.open[p.id]);
    assert.equal(path.at(-1), p.rating);
  }
});

test("rating by round is empty without a market", () => {
  const plain = withSeed("sm-rounds-plain", () =>
    createModeDraft({ category: "hall-of-fame", pool: drawPool("hall-of-fame"), difficulty: "starter" }),
  );
  assert.deepEqual(ratingByRound(plain, plain.pool[0].id), []);
});
