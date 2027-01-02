// Golden digest, part 2 of 4: every rated mode's setup, strength and series (createMatchDraft,
// createSoloModeDraft, modeStrength, simulateMatchSeries, seriesTitle) for 2 pools and 3 seeds. What it pins and
// its re-record notes: tests/helpers/modeRulesGolden.ts.
import assert from "node:assert/strict";
import { test } from "node:test";
import { partDigest } from "../../helpers/goldenDigest";
import { MODE_RULES_DIGESTS, modeRulesGolden } from "../../helpers/modeRulesGolden";

test("rated modes, part 2 of 4, set up, score and play exactly as recorded (golden digest)", () => {
  assert.equal(partDigest(modeRulesGolden, 1), MODE_RULES_DIGESTS[1]);
});
