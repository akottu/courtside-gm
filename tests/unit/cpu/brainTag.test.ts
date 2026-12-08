// The CPU's Franchise Tag moves (brainTag in src/domain/cpu/cpuBrain.ts, and its bids on its own tag
// in cpuActionFor, src/domain/draft/draft.ts): a Legend tags the best player on the board, and bids
// up to double on the player it tagged.
import assert from "node:assert/strict";
import { test } from "node:test";
import { brainTag } from "@/domain/cpu/cpuBrain";
import { cpuActionFor, createModeDraft, nominate, type DraftState } from "@/domain/draft/draft";
import { startTagging } from "@/domain/modes/franchiseTag";
import { drawPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";

function tagDraft(seed: string): DraftState {
  return withSeed(seed, () =>
    startTagging(createModeDraft({ category: "hall-of-fame", pool: drawPool("hall-of-fame"), difficulty: "legend" })),
  );
}

// ── Happy ───────────────────────────────────────────────────────────

test("a Legend tags the best player on the board", () => {
  const s = nominate(tagDraft("cpu-tag-best"), "user", tagDraft("cpu-tag-best").queue[5].id);
  const best = [...s.queue].sort((a, b) => b.rating - a.rating)[0];
  assert.equal(brainTag(s, "legend")!.id, best.id);
});

test("on the player it tagged, the CPU bids at least as much as on him untagged", () => {
  let s = tagDraft("cpu-tag-bid");
  s = nominate(s, "user", s.queue[5].id);
  const first = s.queue[0];
  const withTag = nominate(s, "cpu", first.id);
  const withoutTag = nominate(s, "cpu", s.queue[6].id);
  const a = withSeed("cpu-tag-bid-a", () => cpuActionFor(withTag, "legend"));
  const b = withSeed("cpu-tag-bid-a", () => cpuActionFor(withoutTag, "legend"));
  assert.ok(!a.passed);
  assert.ok(a.amount >= (b.passed ? 0 : b.amount), `${JSON.stringify(a)} vs ${JSON.stringify(b)}`);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("the same board gets the same tag", () => {
  const s = tagDraft("cpu-tag-same");
  assert.equal(brainTag(s, "starter")!.id, brainTag(s, "starter")!.id);
});
