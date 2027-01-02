// Golden digest, part 2 of 4: the CPU arena's drafts (duelDraft), every arena mode and the modes with their own
// round against people's bidder, each finished draft whole. What it pins and its re-record notes:
// tests/helpers/arenaGolden.ts.
import assert from "node:assert/strict";
import { test } from "node:test";
import { partDigest } from "../../helpers/goldenDigest";
import { ARENA_DIGESTS, arenaGolden } from "../../helpers/arenaGolden";

test("the CPU arena, part 2 of 4, drafts exactly as recorded (golden digest)", () => {
  assert.equal(partDigest(arenaGolden, 1), ARENA_DIGESTS[1]);
});
