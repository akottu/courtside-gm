// What the Mystery CPU knows of the draft (mysteryView and revealedIds in
// src/domain/cpu/mysteryBrain.ts): only what a person in its seat would.
import assert from "node:assert/strict";
import { test } from "node:test";
import { mysteryView, revealedIds, withHints } from "@/domain/cpu/mysteryBrain";
import { resolveRound, settle } from "@/domain/draft/draft";
import { withSeed } from "@/domain/rng";
import { POOL, mysteryDraft } from "../../helpers/cpu";

// ── Happy ───────────────────────────────────────────────────────────

test("the hints the CPU bought tell it the player's rating, team, era and position, and nothing else of his", () => {
  const s = mysteryDraft("view-told");
  const real = s.currentPlayer!;
  const told = mysteryView(withHints(s, "cpu", ["rating", "team", "era", "position"]), "k").currentPlayer!;
  assert.equal(told.name, "Mystery Player");
  assert.equal(told.rating, real.rating);
  assert.deepEqual(told.teams, [real.teams[0]]);
  assert.equal(told.era, real.era);
  assert.deepEqual(told.positions, real.positions);
  assert.deepEqual(told.accolades, []);
});

test("the CPU pictures the players still to come, in their slots, as ratings the pool really has", () => {
  const s = mysteryDraft("view-queue");
  const view = mysteryView(s, "k");
  assert.equal(view.queue.length, s.queue.length);
  const ratings = new Set(POOL.map((p) => p.rating));
  view.queue.forEach((p, i) => {
    assert.equal(p.id, s.queue[i].id, "same slots in the same order");
    assert.equal(p.name, "Mystery Player");
    assert.ok(ratings.has(p.rating), `imagined rating ${p.rating}`);
  });
});

test("a player passed back by both sides counts as seen, and the CPU sees him as he is when he comes up again", () => {
  const start = mysteryDraft("view-seen");
  const up = start.currentPlayer!;
  assert.equal(revealedIds(start).size, 0);
  const passed = withSeed("view-seen:r", () => resolveRound(start, { passed: true }, { passed: true }));
  assert.ok(revealedIds(passed).has(up.id));
  const again = { ...settle(passed), currentPlayer: up };
  assert.deepEqual(mysteryView(again, "k").currentPlayer, up);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("with no hints the CPU sees the player up only as a Mystery Player with one likely position", () => {
  const s = mysteryDraft("view-blind");
  const blind = mysteryView(s, "k").currentPlayer!;
  assert.equal(blind.name, "Mystery Player");
  assert.equal(blind.era, "");
  assert.deepEqual(blind.teams, []);
  assert.equal(blind.positions.length, 1);
});

test("the user's hints tell the CPU nothing", () => {
  const s = mysteryDraft("view-user");
  const blind = mysteryView(s, "k").currentPlayer!;
  const userHinted = mysteryView(withHints(s, "user", ["rating", "team", "era"]), "k").currentPlayer!;
  assert.deepEqual(userHinted, blind);
});

test("with no hints the CPU pictures the pool's weakest and strongest hidden players at the same rating", () => {
  const s = mysteryDraft("view-same");
  const pictured = (i: number) => mysteryView({ ...s, currentPlayer: sorted[i] }, "k").currentPlayer!.rating;
  const sorted = [...s.pool].sort((a, b) => a.rating - b.rating);
  assert.notEqual(sorted[0].rating, sorted[sorted.length - 1].rating);
  assert.equal(pictured(0), pictured(sorted.length - 1));
});

// Invalid input: not applicable. The view is built from the draft engine's own state.
