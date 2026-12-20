/** createMatchDraft: a head-to-head draft for a mode: its pool, budgets, roster rules and mode twists. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { getDraftRules } from "@/domain/draft/draftRules";
import { GAME_MODES, createMatchDraft, startingBudgets } from "@/domain/modes/modes";
import { pairOf } from "@/domain/modes/packageDeal";
import { giveTakePairOf } from "@/domain/modes/giveAndTake";
import { getPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";
import { DEFAULT_POOL } from "@/domain/types";

test("every mode draws its own pool size of distinct players, from the chosen pool, for two people", () => {
  const inPool = new Set(getPool(DEFAULT_POOL).map((p) => p.id));
  for (const m of GAME_MODES) {
    const d = withSeed(`match-${m.id}`, () => createMatchDraft(m.id, DEFAULT_POOL));
    // Package Deal's and Give and Take's boards hold pairs: each stand-in is two of the pool's players.
    const pairOfGiveTake = (id: number) => {
      const pair = giveTakePairOf(d, id);
      return pair ? [pair.better, pair.worse] : [];
    };
    const players =
      m.id === "package-deal"
        ? d.pool.flatMap((p) => pairOf(d, p.id) ?? [])
        : d.giveTake
          ? d.pool.flatMap((p) => pairOfGiveTake(p.id))
          : d.pool;
    assert.equal(players.length, m.poolSize, m.id);
    assert.equal(new Set(players.map((p) => p.id)).size, players.length, `${m.id}: no player twice`);
    assert.ok(
      players.every((p) => inPool.has(p.id)),
      `${m.id}: players come from the pool`,
    );
    assert.deepEqual(d.humans, ["user", "cpu"]);
    assert.equal(d.userRoster.length, getDraftRules(m.rules).rosterSize, m.id);
  }
});

test("every mode but Deficit gives both sides the mode's full budget", () => {
  for (const m of GAME_MODES.filter((g) => g.id !== "deficit")) {
    const d = withSeed(`budget-${m.id}`, () => createMatchDraft(m.id, DEFAULT_POOL));
    assert.deepEqual(startingBudgets(d), { user: m.budget, cpu: m.budget }, m.id);
  }
});

test("Deficit shorts exactly one side, to $10–$20, and either side can be the short one", () => {
  const full = GAME_MODES.find((m) => m.id === "deficit")!.budget;
  const shortSides = new Set<string>();
  for (let i = 0; i < 20; i++) {
    const { user, cpu } = startingBudgets(withSeed(`deficit-${i}`, () => createMatchDraft("deficit", DEFAULT_POOL)));
    assert.equal(Math.max(user, cpu), full);
    const short = Math.min(user, cpu);
    assert.ok(short >= 10 && short <= 20 && short < full, `${short}`);
    shortSides.add(user < cpu ? "user" : "cpu");
  }
  assert.deepEqual(Array.from(shortSides).sort(), ["cpu", "user"]);
});

test("mode twists are switched on: Sunk Cost pays lost bids, Nomination starts by nominating, X-Factor deals traits", () => {
  const sunk = withSeed("tw-sunk", () => createMatchDraft("sunk-cost", DEFAULT_POOL));
  assert.equal(sunk.allPay, true);
  const nom = withSeed("tw-nom", () => createMatchDraft("nomination", DEFAULT_POOL));
  assert.equal(nom.phase, "nominating");
  const xf = withSeed("tw-xf", () => createMatchDraft("xfactor", DEFAULT_POOL));
  assert.ok(
    xf.pool.every((p) => xf.xfactor?.traits[p.id]),
    "every pool player has a trait",
  );
});

test("a plain Standard match has no twists", () => {
  const d = withSeed("tw-std", () => createMatchDraft("standard", DEFAULT_POOL));
  assert.equal(d.allPay, undefined);
  assert.equal(d.xfactor, undefined);
  assert.equal(d.phase, "bidding");
});

test("the same seed draws the same match", () => {
  const a = withSeed("same-match", () => createMatchDraft("full-gm", DEFAULT_POOL));
  const b = withSeed("same-match", () => createMatchDraft("full-gm", DEFAULT_POOL));
  assert.deepEqual(a, b);
});

test("an unknown pool id gives an empty pool with no player up for bid", () => {
  const d = withSeed("bad-pool", () => createMatchDraft("blacktop", "no-such-pool"));
  assert.deepEqual(d.pool, []);
  assert.equal(d.currentPlayer, null);
});
