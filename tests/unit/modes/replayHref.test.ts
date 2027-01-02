/**
 * Action: Play again on a finished set-up (replayHref in src/domain/modes/replay.ts): the Play again button on a
 * saved game and the home page's Play button both go where this says. A pool mode plays the same pool vs the CPU at
 * the same level again; a run starts over; a mode with no Play again gets none.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { replayHref, replayMode } from "@/domain/modes/replay";
import { soloModeOf } from "@/domain/modes/storedModes";
import { MODE_CATALOG } from "@/domain/modes/catalog";

const POOL = "all-star";

// ── Happy ───────────────────────────────────────────────────────────

test("a 1v1 mode plays the same pool again on its own page", () => {
  assert.equal(replayHref({ mode: "blacktop", category: POOL }), `/blacktop?category=${POOL}`);
  assert.equal(replayHref({ mode: "xfactor", category: POOL }), `/x-factor?category=${POOL}`);
});

test("Deficit keeps its pool too, like every other pool mode", () => {
  assert.equal(replayHref({ mode: "deficit", category: POOL }), `/deficit?category=${POOL}`);
  assert.equal(
    replayHref({ mode: "deficit", category: POOL }, { savedGame: true }),
    `/deficit?category=${POOL}&replay=1`,
  );
});

test("a level above Starter carries over; Starter is left off the link", () => {
  assert.equal(
    replayHref({ mode: "full-gm", category: POOL, difficulty: "legend" }),
    `/full-gm?category=${POOL}&diff=legend`,
  );
  assert.equal(replayHref({ mode: "full-gm", category: POOL, difficulty: "starter" }), `/full-gm?category=${POOL}`);
});

test("a Standard game plays again on the draft page; from a saved game it says it's a replay (no unlock check)", () => {
  assert.equal(replayHref({ mode: "standard", category: POOL }), `/draft?category=${POOL}`);
  assert.equal(
    replayHref({ mode: "standard", category: POOL }, { savedGame: true }),
    `/draft?category=${POOL}&replay=1`,
  );
});

test("a run starts over on its page, whatever pool and level it was", () => {
  for (const mode of ["gauntlet", "playoff-run", "cinderella", "survivor"])
    assert.equal(replayHref({ mode, category: POOL, difficulty: "legend" }, { savedGame: true }), `/${mode}`, mode);
});

test("saved CPU and head-to-head games play again as Standard", () => {
  for (const saved of ["cpu", "pvp_async", "pvp_live", null, undefined]) assert.equal(soloModeOf(saved), "standard");
  assert.equal(soloModeOf("deficit"), "deficit");
});

test("every mode with a page you can start, except puzzles, has a Play again link on that page", () => {
  for (const m of MODE_CATALOG.filter((m) => !m.soon && m.kind !== "Puzzle")) {
    const href = replayHref({ mode: m.id, category: POOL });
    assert.ok(href?.startsWith(m.href.split("?")[0]), `${m.id}: ${href}`);
  }
});

// ── Sad: nothing to play again ──────────────────────────────────────

test("a puzzle or a removed mode has no Play again", () => {
  for (const mode of ["perfect-team", "higher-lower", "beat-the-number", "rescue-job", "career"]) {
    assert.equal(replayHref({ mode, category: POOL }), null, mode);
    assert.equal(replayMode(mode), null, mode);
  }
});

test("a mode whose page was folded into another's plays again there", () => {
  assert.equal(replayMode("open-book")?.id, "give-and-take");
  assert.equal(replayHref({ mode: "open-book", category: POOL }), `/give-and-take?category=${POOL}`);
  assert.equal(replayHref({ mode: "mulligan", category: POOL }), `/locker-room?category=${POOL}`);
});

test("a mode with no page (Cut and Choose, Franchise Tag) has no Play again", () => {
  assert.equal(replayHref({ mode: "cut-and-choose", category: POOL }), null);
  assert.equal(replayHref({ mode: "franchise-tag", category: POOL }), null);
});

// ── Invalid input ───────────────────────────────────────────────────

test("no pool: Standard picks a random one, other pool modes open without one", () => {
  assert.equal(replayHref({ mode: "standard", category: null }), "/draft?category=random");
  assert.equal(replayHref({ mode: "steal", category: null, difficulty: "pro" }), "/steal?diff=pro");
});

test("an unknown or empty mode id has no Play again", () => {
  assert.equal(replayHref({ mode: "not-a-mode", category: POOL }), null);
  assert.equal(replayHref({ mode: "", category: POOL }), null);
  assert.equal(replayMode(""), null);
  assert.equal(replayHref({ mode: "cpu", category: POOL }), null, "a stored mode, not a catalog id: soloModeOf first");
});
