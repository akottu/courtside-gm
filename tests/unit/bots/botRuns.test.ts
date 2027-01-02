// The AI GMs' solo runs (src/domain/pvp/botModes.ts): a Cinderella round drafted with
// the full budget against the expected seed's level (playBotGame), and a whole
// Survivor run (playBotSurvivorRun): the draft, then round after round against
// a fresh CPU team, its best player retiring after each win, until a series is
// lost or BOT_SURVIVOR_MAX_ROUNDS.
import assert from "node:assert/strict";
import { test } from "node:test";
import { playBotGame } from "@/domain/pvp/botModes";
import { BOT_SURVIVOR_MAX_ROUNDS, playBotSurvivorRun } from "@/domain/pvp/botPlay";
import { STARTING_BUDGET } from "@/domain/types";
import { survivorLevel } from "@/domain/modes/survivor";

const BOT = "b0100000-0000-0000-0000-000000000001";
type Slot = { player_id: number; bid_amount: number };
const roster = (g: { user_roster: unknown }) => g.user_roster as Slot[];
const spent = (g: { user_roster: unknown }) => roster(g).reduce((s, r) => s + r.bid_amount, 0);

// ── Happy ───────────────────────────────────────────────────────────

test("a Cinderella round is saved in its mode, drafted with the full budget", () => {
  for (const round of [1, 4]) {
    const g = playBotGame("cinderella", BOT, "all-star", `cin-${round}`, round)!;
    assert.equal(g.mode, "cinderella");
    assert.equal(roster(g).length, 5);
    assert.ok(spent(g) <= STARTING_BUDGET, `round ${round}: spent ${spent(g)}`);
    assert.equal("start_budget" in g, false);
  }
});

test("a Survivor run: rounds 1, 2, 3… at each round's level, every one won but the last (or the cap)", () => {
  const run = playBotSurvivorRun(BOT, "all-star", "srv-run")!;
  assert.ok(run.length >= 1 && run.length <= BOT_SURVIVOR_MAX_ROUNDS);
  run.forEach((r, i) => {
    assert.equal(r.round, i + 1);
    assert.equal(r.level, survivorLevel(r.round));
    assert.equal(r.game.mode, "survivor");
    if (i < run.length - 1) assert.equal(r.game.user_won, true, `round ${r.round} was won to go on`);
  });
  const last = run.at(-1)!;
  assert.ok(!last.game.user_won || run.length === BOT_SURVIVOR_MAX_ROUNDS);
});

test("after a Survivor win the best player has retired: the next round's lineup is different", () => {
  for (const seed of ["srv-a", "srv-b", "srv-c", "srv-d"]) {
    const run = playBotSurvivorRun(BOT, "legend", seed)!;
    if (run.length < 2) continue;
    const ids = (k: number) =>
      roster(run[k].game)
        .map((r) => r.player_id)
        .sort()
        .join(",");
    assert.notEqual(ids(0), ids(1));
    return;
  }
  assert.fail("no run went past round 1");
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a lost round ends a Survivor run: nothing is played after it", () => {
  let checked = 0;
  for (const seed of ["srv-x", "srv-y", "srv-z", "srv-w", "srv-v"]) {
    const run = playBotSurvivorRun(BOT, "rookie", seed)!;
    const lost = run.findIndex((r) => !r.game.user_won);
    if (lost < 0) continue;
    assert.equal(lost, run.length - 1);
    checked++;
  }
  assert.ok(checked > 0, "a Rookie bot lost somewhere");
});
