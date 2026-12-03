// A draft's roster rules by id: getDraftRules (src/domain/draft/draftRules.ts).
// A draft names its rules by id; a missing id (old saved and head-to-head
// states) means the standard five-man game.
import assert from "node:assert/strict";
import { test } from "node:test";
import { getDraftRules, type DraftRulesId } from "@/domain/draft/draftRules";
import { madeUpPlayer } from "../../helpers/draft";

// ── Happy ───────────────────────────────────────────────────────────

test("each id gives its own rules: slots, labels and position penalties", () => {
  const std = getDraftRules("standard");
  assert.deepEqual([std.id, std.rosterSize, [...std.slotLabels]], ["standard", 5, ["PG", "SG", "SF", "PF", "C"]]);
  assert.equal(std.penalty(["C"], 0), 12);
  const bt = getDraftRules("blacktop");
  assert.deepEqual([bt.id, bt.rosterSize, [...bt.slotLabels]], ["blacktop", 3, ["G", "W", "B"]]);
  const gm = getDraftRules("full-gm");
  assert.deepEqual([gm.id, gm.rosterSize, gm.slotTieBreak, gm.slotWeights?.length], ["full-gm", 13, "first", 13]);
  const pk = getDraftRules("package");
  assert.deepEqual([pk.id, pk.rosterSize, pk.penalty(["C"], 0)], ["package", 3, 0]);
});

test("Package Deal leaves its pairs where they are at the end (the best five are picked later)", () => {
  const pairs = [madeUpPlayer(80, ["C"]), madeUpPlayer(80, ["PG"]), null].map((pl) =>
    pl ? { player: pl, paid: 1, userBid: 1, cpuBid: 0 } : null,
  );
  assert.deepEqual(getDraftRules("package").reoptimize(pairs), pairs);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("no id (an old saved or head-to-head state) means the standard game", () => {
  assert.equal(getDraftRules(undefined).id, "standard");
  assert.equal(getDraftRules(null).id, "standard");
});

// ── Invalid input ───────────────────────────────────────────────────

test("an id the game doesn't know means the standard game", () => {
  assert.equal(getDraftRules("no-such-rules" as DraftRulesId).id, "standard");
  assert.equal(getDraftRules("" as DraftRulesId).id, "standard");
});
