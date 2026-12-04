// How a group game's finished draft is played out (playGroupFinish,
// src/domain/pvp/groupRoundRobin.ts): Sealed List and Read the Room play a
// round robin, every other group mode a bracket.
// Invalid input: an unknown mode gets the bracket (below).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveGroupDraft, type GroupState } from "@/domain/pvp/groupDraft";
import { playGroupFinish } from "@/domain/pvp/groupRoundRobin";
import { withSeed } from "@/domain/rng";
import { GROUP_STYLES, groupListFor, newGroup } from "../../helpers/pvp";

function drafted(seed: string, n: number): GroupState {
  const start = newGroup(seed, "hall-of-fame", n);
  const lists = start.seats.map((_, seat) => groupListFor(start, seat, GROUP_STYLES.mixed(seat)));
  return withSeed(seed, () => resolveGroupDraft(start, lists));
}
const STATE = drafted("finish", 4);

// ── Happy ────────────────────────────────────────────────────────────

test("Sealed List and Read the Room get a round robin: standings and every pairing, no bracket rounds", () => {
  for (const mode of ["sealed-list", "read-the-room"]) {
    const r = withSeed("finish-sl", () => playGroupFinish(mode, STATE));
    assert.equal(r.table?.length, 4, mode);
    assert.equal(r.games?.length, 6, mode);
    assert.deepEqual(r.rounds, [], mode);
  }
});

// ── Sad ──────────────────────────────────────────────────────────────

test("Playoff Run gets a bracket and no standings table", () => {
  const r = withSeed("finish-pr", () => playGroupFinish("playoff-run", STATE));
  assert.equal(r.table, undefined);
  assert.ok(r.rounds.length > 0);
});

// ── Invalid input ────────────────────────────────────────────────────

test("a mode it doesn't know gets the bracket", () => {
  const r = withSeed("finish-x", () => playGroupFinish("not-a-mode", STATE));
  assert.equal(r.table, undefined);
  assert.ok(r.rounds.length > 0);
});
