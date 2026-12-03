// Golden digest, part 3 of 4: every 4th of 192 seeded sealed group drafts (every game
// type, 3-8 GMs, four bidding styles), drafted and played through the bracket. Pins
// resolveGroupDraft and playBracket. Re-record notes: tests/helpers/groupGolden.ts.
import assert from "node:assert/strict";
import { test } from "node:test";
import { GROUP_DRAFT_DIGESTS, groupDrafts } from "../../helpers/groupGolden";
import { partDigest } from "../../helpers/goldenDigest";

test("sealed group drafts, part 3 of 4, play out exactly as recorded (golden digest)", () => {
  assert.equal(partDigest(groupDrafts, 2), GROUP_DRAFT_DIGESTS[2]);
});
