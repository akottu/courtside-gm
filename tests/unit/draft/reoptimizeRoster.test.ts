// Re-seating a finished roster: reoptimizeRoster (src/domain/draft/draft.ts).
// Placement during the draft is greedy, so the end of the draft re-seats every
// player for the least total position penalty (the standard game, group
// drafts, the career page's CPU roster).
// Invalid input: n/a, the roster comes from the draft engine.
import assert from "node:assert/strict";
import { test } from "node:test";
import { reoptimizeRoster } from "@/domain/draft/draft";
import { getDraftRules } from "@/domain/draft/draftRules";
import type { Player, Roster } from "@/domain/types";
import { madeUpPlayer } from "../../helpers/draft";
import { won } from "../../helpers/coreCpu";

const pos = (r: Roster) => r.map((e) => (e ? e.player.positions.join("/") : null));
const p = (positions: string[]): Player => madeUpPlayer(80, positions);

// ── Happy ───────────────────────────────────────────────────────────

test("a greedy placement is fixed: a PG/SG who took PG moves to SG so the pure point guard can play PG", () => {
  const roster: Roster = [won(p(["PG", "SG"])), won(p(["PG"])), won(p(["SF"])), won(p(["PF"])), won(p(["C"]))];
  const next = reoptimizeRoster(roster);
  assert.deepEqual(pos(next), ["PG", "PG/SG", "SF", "PF", "C"]);
});

test("each player keeps what he was paid when he moves", () => {
  const center = { ...won(p(["C"])), paid: 9 };
  const roster: Roster = [center, won(p(["SG"])), won(p(["SF"])), won(p(["PF"])), { ...won(p(["PG"])), paid: 3 }];
  const next = reoptimizeRoster(roster);
  assert.deepEqual(
    next.map((e) => e?.paid),
    [3, 1, 1, 1, 9],
  );
});

test("other rules re-seat by their own positions: a Blacktop three goes guard, wing, big", () => {
  const roster: Roster = [won(p(["C"])), won(p(["PG"])), won(p(["SF"]))];
  assert.deepEqual(pos(reoptimizeRoster(roster, getDraftRules("blacktop"))), ["PG", "SF", "C"]);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a roster already in its best seats comes back the same", () => {
  const roster: Roster = ["PG", "SG", "SF", "PF", "C"].map((x) => won(p([x])));
  assert.deepEqual(reoptimizeRoster(roster), roster);
});

test("one player or none: nothing to re-seat", () => {
  const one: Roster = [null, null, null, null, won(p(["C"]))];
  assert.equal(reoptimizeRoster(one), one);
  const none: Roster = [null, null, null, null, null];
  assert.equal(reoptimizeRoster(none), none);
});

test("a partial roster keeps each player in a slot that fits him: a center stays at C", () => {
  // A draft that ends short (a short pool) used to re-seat two players into slots 0 and 1.
  const roster: Roster = [won(p(["PG"])), null, null, null, won(p(["C"]))];
  assert.deepEqual(pos(reoptimizeRoster(roster)), ["PG", null, null, null, "C"]);
});

test("a partial roster moves a player to an open slot that fits him: a center at PG goes to C", () => {
  const roster: Roster = [won(p(["C"])), won(p(["SG"])), null, null, null];
  assert.deepEqual(pos(reoptimizeRoster(roster)), [null, "SG", null, null, "C"]);
});

test("a partial Blacktop roster seats its big at Big, not at Wing", () => {
  const roster: Roster = [won(p(["C"])), won(p(["PG"])), null];
  assert.deepEqual(pos(reoptimizeRoster(roster, getDraftRules("blacktop"))), ["PG", null, "C"]);
});
