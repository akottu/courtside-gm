/** pickRandomPool: picks a pool big enough to play, for Quick Play and modes that don't let you choose. */
import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { getPool } from "@/domain/players/pools";
import { pickRandomPool, viablePools } from "@/domain/players/randomPool";
import { withSeed } from "@/domain/rng";
import { DEFAULT_POOL } from "@/domain/types";

/** Runs `fn` with Math.random returning `value`, then puts it back. */
function withRandom<T>(value: number, fn: () => T): T {
  const m = mock.method(Math, "random", () => value);
  try {
    return fn();
  } finally {
    m.mock.restore();
  }
}

test("every pick a random draw can make is a pool with at least ten players, and each such pool can be picked", () => {
  const viable = viablePools();
  viable.forEach((id, i) => {
    const pick = withRandom((i + 0.5) / viable.length, () => pickRandomPool());
    assert.equal(pick, id);
    assert.ok(getPool(pick).length >= 10, pick);
  });
});

test("every pick a random draw can make for Full GM is a pool with at least 26 players", () => {
  const big = viablePools(26);
  big.forEach((id, i) => {
    const pick = withRandom((i + 0.5) / big.length, () => pickRandomPool(26));
    assert.equal(pick, id);
    assert.ok(getPool(pick).length >= 26, pick);
  });
});

test("with a can-play rule, every pick a draw can make is one it allows (a player's unlocked pools)", () => {
  const allowed = new Set(viablePools().slice(0, 3));
  const canPlay = (id: string) => allowed.has(id);
  for (const r of [0, 0.25, 0.5, 0.75, 0.999]) {
    assert.ok(allowed.has(withRandom(r, () => pickRandomPool(10, canPlay))), String(r));
  }
});

test("when the rule allows no pool big enough, it falls back to the default pool", () => {
  assert.equal(
    pickRandomPool(10, () => false),
    DEFAULT_POOL,
  );
});

test("when no pool is big enough, it falls back to the default pool", () => {
  assert.equal(pickRandomPool(100_000), DEFAULT_POOL);
});

test(
  "the same seed picks the same pool",
  { todo: "violations.md: pickRandomPool uses Math.random() (unseeded, against the domain rule)" },
  () => {
    const picks = Array.from({ length: 10 }, () => withSeed("pick", () => pickRandomPool()));
    assert.equal(new Set(picks).size, 1, picks.join(", "));
  },
);
