// Golden digest, part 2 of 4: every 4th of 480 seeded CPU games (a fixed scripted
// user against the CPU, draft through series). What it pins and its re-record notes:
// tests/helpers/cpuGameGolden.ts.
import assert from "node:assert/strict";
import { test } from "node:test";
import { CPU_GAME_DIGESTS, cpuGames } from "../../helpers/cpuGameGolden";
import { partDigest } from "../../helpers/goldenDigest";

test("CPU games, part 2 of 4, play out exactly as recorded (golden digest)", () => {
  assert.equal(partDigest(cpuGames, 1), CPU_GAME_DIGESTS[1]);
});
