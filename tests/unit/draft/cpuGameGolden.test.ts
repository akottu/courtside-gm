// Golden digest: 480 seeded CPU games (a fixed scripted user against the CPU,
// draft through series) hashed by tests/helpers/cpuGameGolden.ts. Any change to
// the draft engine, CPU bidding, chemistry or the series simulation that
// changes a result changes the digest. Played split across processes
// (tests/helpers/shardedDigest.ts); the digest is the same as one process gives.
import assert from "node:assert/strict";
import { test } from "node:test";
import { shardedDigest } from "../../helpers/shardedDigest";

// Baseline re-recorded for data-only changes: the NBA 75 pool, then jersey teams
// and numbers (game outcomes verified identical both times). Re-recorded again
// on Nov 25 2026 after three weeks of deliberate changes: new pools (more games
// per run), the ratings passes, CPU bidding floors and tiers, and chemistry.
// Re-recorded Nov 27 2026: the CPU brain (src/domain/cpu/cpuBrain) and luck that depends on
// the players dealt (src/domain/simulation/luck).
test("480 seeded CPU games play out exactly as recorded (golden digest)", async () => {
  assert.equal(
    await shardedDigest("tests/helpers/cpuGameGolden.ts", "games"),
    "480 games digest a18e04da858cd4176f14957a0bc6b21aaa7ba40d4e5313b8cded251f54ff2d8d",
  );
});
