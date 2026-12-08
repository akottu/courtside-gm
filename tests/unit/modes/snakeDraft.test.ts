// Snake Draft (src/domain/modes/snakeDraft.ts, picks in src/domain/draft/draft.ts):
// no money, twelve on the board, picks go 1-2-2-2-2-1 until each side has five,
// and picking a player makes him yours there and then.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createModeDraft, nominate, type DraftState } from "@/domain/draft/draft";
import {
  snakeOnClock,
  SNAKE_PICKS_EACH,
  SNAKE_POOL_SIZE,
  snakeBoard,
  snakeOrder,
  snakePicks,
  startSnakeDraft,
} from "@/domain/modes/snakeDraft";
import { drawPool, getPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";
import type { Side } from "@/domain/types";

/** A fresh snake draft on a seeded board, `first` on the clock. */
function snakeDraft(seed: string, first: Side, pool = "modern-day"): DraftState {
  return withSeed(seed, () =>
    startSnakeDraft(
      createModeDraft({ category: pool, pool: snakeBoard(drawPool(pool), getPool(pool)), difficulty: "starter" }),
      first,
    ),
  );
}

/** Whoever's on the clock takes the best-rated player left, until the draft's done. */
function playOut(s: DraftState): { state: DraftState; turns: Side[] } {
  const turns: Side[] = [];
  for (let i = 0; i < 20 && s.phase === "nominating"; i++) {
    const side = s.nomination!.next;
    turns.push(side);
    s = nominate(s, side, [...s.queue].sort((a, b) => b.rating - a.rating)[0].id);
  }
  return { state: s, turns };
}

// ── Happy ───────────────────────────────────────────────────────────

test("the order snakes from whoever won the flip: A B B A A B B A A B, five each", () => {
  assert.deepEqual(snakeOrder("user"), ["user", "cpu", "cpu", "user", "user", "cpu", "cpu", "user", "user", "cpu"]);
  assert.deepEqual(snakeOrder("cpu"), ["cpu", "user", "user", "cpu", "cpu", "user", "user", "cpu", "cpu", "user"]);
});

test("the board is the drawn ten plus two more, twelve different men", () => {
  withSeed("snake-board", () => {
    const drawn = drawPool("modern-day");
    const board = snakeBoard(drawn, getPool("modern-day"));
    assert.equal(board.length, SNAKE_POOL_SIZE);
    assert.deepEqual(board.slice(0, drawn.length), drawn);
    assert.equal(new Set(board.map((p) => p.name)).size, SNAKE_POOL_SIZE);
  });
});

test("a fresh snake draft has no money and the flip winner on the clock", () => {
  const s = snakeDraft("snake-fresh", "cpu");
  assert.equal(s.phase, "nominating");
  assert.equal(s.nomination!.next, "cpu");
  assert.deepEqual([s.userBudget, s.cpuBudget], [0, 0]);
  assert.equal(s.queue.length, SNAKE_POOL_SIZE);
});

test("picking a player makes him yours for nothing, and the turn goes on in snake order", () => {
  const s = snakeDraft("snake-pick", "user");
  const pick = s.queue[3];

  const next = nominate(s, "user", pick.id);

  assert.ok(next.userRoster.some((e) => e?.player.id === pick.id && e.paid === 0));
  assert.ok(!next.queue.some((p) => p.id === pick.id));
  assert.equal(next.phase, "nominating");
  assert.equal(next.nomination!.next, "cpu");
  assert.deepEqual(snakePicks(next), [{ side: "user", player: pick }]);
});

test("a whole draft runs the snake order and ends with five each and two left over", () => {
  const { state, turns } = playOut(snakeDraft("snake-whole", "cpu"));

  assert.deepEqual(turns, snakeOrder("cpu"));
  assert.equal(state.phase, "done");
  assert.equal(state.userRoster.filter(Boolean).length, SNAKE_PICKS_EACH);
  assert.equal(state.cpuRoster.filter(Boolean).length, SNAKE_PICKS_EACH);
  assert.ok(state.history.every((h) => !h.autoAwarded && h.amountPaid === 0));
});

test("whoever's on the clock is named until the draft's done, then nobody", () => {
  const s = snakeDraft("snake-clock", "cpu");
  assert.equal(snakeOnClock(s), "cpu");
  assert.equal(snakeOnClock(playOut(s).state), null);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("the side that isn't on the clock can't pick: nothing changes", () => {
  const s = snakeDraft("snake-wrong-side", "user");
  assert.equal(nominate(s, "cpu", s.queue[0].id), s);
});

test("the second side picks twice in a row before the first goes again", () => {
  let s = snakeDraft("snake-double", "user");
  s = nominate(s, "user", s.queue[0].id);
  s = nominate(s, "cpu", s.queue[0].id);
  assert.equal(s.nomination!.next, "cpu");
  assert.equal(nominate(s, "user", s.queue[0].id), s, "the first side waits");
});

// ── Invalid input ───────────────────────────────────────────────────

test("a player who isn't on the board can't be picked: nothing changes", () => {
  const s = snakeDraft("snake-not-on-board", "user");
  const taken = nominate(s, "user", s.queue[0].id);
  assert.equal(nominate(taken, "cpu", s.queue[0].id), taken, "already picked");
  assert.equal(nominate(taken, "cpu", -1), taken, "no such player");
});
