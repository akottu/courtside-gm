// The kinds of game an AI GM's mode is built from (src/domain/pvp/botModeKinds.ts): a 5-man draft with the
// mode's own rules (fiveMan), the CPU arena's draft (arena), a mode's own roster (ownRoster), and the best-of-7
// they share (bestOf7). Every real mode's game is pinned by the golden (botGamesGolden.part*.test.ts); these tests
// check what each builder does with the rules it's given.
import assert from "node:assert/strict";
import { test } from "node:test";
import { arena, bestOf7, fiveMan, ownRoster, type BotGame } from "@/domain/pvp/botModeKinds";
import type { BotGameRow } from "@/domain/pvp/botPlay";
import { createModeDraft, type DraftState } from "@/domain/draft/draft";
import { drawPool } from "@/domain/players/pools";
import { modeStrength } from "@/domain/modes/modes";
import { simulateSeries } from "@/domain/simulation/simulation";
import { withSeed } from "@/domain/rng";
import { duelDraft } from "@/domain/cpu/cpuArena";

const POOL = "modern-day";
const game = (seed: string, over: Partial<BotGame> = {}): BotGame => ({
  botId: "b0100000-0000-0000-0000-000000000005",
  botSkill: "all-star",
  seed,
  round: 1,
  opponent: "starter",
  pool: POOL,
  canPlay: () => true,
  ...over,
});
const slots = (g: BotGameRow) =>
  g.user_roster as { player_id: number; bid_amount: number; position_assigned: string }[];
const filled = (): DraftState => {
  const players = drawPool(POOL);
  const d = createModeDraft({ category: POOL, pool: players, difficulty: "starter" });
  const entry = (i: number) => ({ player: players[i], paid: 1, userBid: 1, cpuBid: 0 });
  return {
    ...d,
    userRoster: d.userRoster.map((_, i) => entry(2 * i)),
    cpuRoster: d.cpuRoster.map((_, i) => entry(2 * i + 1)),
  };
};

// ── Happy ───────────────────────────────────────────────────────────

test("fiveMan: a 5-man draft saved in its mode, against the opponent given, no start budget", () => {
  const g = fiveMan("mystery").play(game("kind-5"))! as BotGameRow;
  assert.equal(g.mode, "mystery");
  assert.equal(g.category, POOL);
  assert.equal(slots(g).length, 5);
  assert.equal("start_budget" in g, false);
});

test("fiveMan: the mode's budgets are drafted with and the start budget saved", () => {
  const g = fiveMan("deficit", { budgets: () => ({ user: 12, cpu: 25, saved: 12 }) }).play(
    game("kind-5b"),
  )! as BotGameRow;
  assert.equal(g.start_budget, 12);
  assert.ok(slots(g).reduce((n, s) => n + s.bid_amount, 0) <= 12);
});

test("arena: drafted through the CPU arena, each side's strength by the mode's own formula", () => {
  const g = arena("luxury-tax").play(game("kind-arena"))! as BotGameRow;
  assert.equal(g.mode, "luxury-tax");
  assert.equal(g.category, POOL);
  const d = duelDraft("luxury-tax", "all-star", "starter", "kind-arena", POOL);
  assert.equal(g.user_avg_rating, Number(modeStrength("luxury-tax", d.userRoster, POOL).toFixed(2)));
  assert.equal(g.cpu_avg_rating, Number(modeStrength("luxury-tax", d.cpuRoster, POOL).toFixed(2)));
});

test("ownRoster: the pool cut to the mode's size, its budget, and its own position names", () => {
  const g = ownRoster("blacktop", {
    poolSize: 12,
    shuffleStream: "kind-shuffle",
    rules: "blacktop",
    budget: 20,
    level: "starter",
    positionLabels: { G: "Guard", W: "Wing", B: "Big" },
    finish: (d) => ({
      series: simulateSeries(d.userRoster, d.cpuRoster, d.category, "kind-own"),
      strength: { user: 1, cpu: 2 },
      line: "9-9",
    }),
  }).play(game("kind-own"))! as BotGameRow;
  assert.equal(g.series_result, "9-9");
  assert.equal(g.user_avg_rating, 1);
  assert.deepEqual(
    slots(g)
      .map((s) => s.position_assigned)
      .sort(),
    ["Big", "Guard", "Wing"],
  );
  assert.ok(slots(g).reduce((n, s) => n + s.bid_amount, 0) <= 20);
});

test("bestOf7: the series streamed by the mode's name, its score line and winner", () => {
  const d = filled();
  const played = withSeed("kind-7", () => bestOf7(d, game("kind-7"), "mystery"));
  const same = withSeed("kind-7", () => simulateSeries(d.userRoster, d.cpuRoster, POOL, "bot-mystery-kind-7", {}));
  assert.deepEqual(played.series, same);
  assert.equal(played.won, same.winner === "user");
  assert.equal(played.line, `${Math.max(same.userWins, same.cpuWins)}-${Math.min(same.userWins, same.cpuWins)}`);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("fiveMan: the mode's own CPU level beats the opponent given, and its start is applied", () => {
  let started = 0;
  const g = fiveMan("gauntlet", {
    level: () => "legend",
    start: (d) => {
      started++;
      assert.equal(d.difficulty, "legend");
      return d;
    },
  }).play(game("kind-5c", { opponent: "rookie" }));
  assert.ok(g);
  assert.equal(started, 1);
});

test("arena: the mode's rosters after the draft and its own series replace the defaults", () => {
  const g = arena("steal", {
    finish: (d) => ({ ...d, cpuRoster: d.userRoster }),
    series: (d, seed) => simulateSeries(d.userRoster, d.cpuRoster, d.category, `kind-${seed}`, { winsNeeded: 1 }),
  }).play(game("kind-arena2"))! as BotGameRow;
  assert.deepEqual(g.cpu_roster, g.user_roster);
  assert.equal(g.series_log.length, 1);
  assert.equal(g.user_avg_rating, g.cpu_avg_rating);
});

test("ownRoster: a pool too small for the mode plays no game", () => {
  const tooBig = ownRoster("full-gm", {
    poolSize: 100_000,
    shuffleStream: "kind-shuffle",
    rules: "full-gm",
    budget: 100,
    level: "all-star",
    positionLabels: {},
    finish: () => assert.fail("no draft to finish"),
  });
  assert.equal(tooBig.play(game("kind-small")), null);
});
