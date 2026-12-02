// Rating changes for groups from before placement ratings (groupRatingChanges,
// src/domain/pvp/groupDraft.ts): every bracket series is an Elo game between its two GMs.
import assert from "node:assert/strict";
import { test } from "node:test";
import { groupRatingChanges, playBracket, resolveGroupDraft } from "@/domain/pvp/groupDraft";
import { withSeed } from "@/domain/rng";
import { GROUP_STYLES, groupListFor, newGroup } from "../../helpers/pvp";

function results(seed: string, n: number) {
  const start = newGroup(seed, "modern-day", n);
  const lists = start.seats.map((_, seat) => groupListFor(start, seat, GROUP_STYLES.mixed(seat)));
  return withSeed(seed, () => playBracket(resolveGroupDraft(start, lists)));
}

test("among equal ratings, changes add up to zero and the champion gains", () => {
  const r = results("elo", 6);

  const changes = groupRatingChanges(r, () => 1000);

  assert.equal(
    changes.reduce((t, c) => t + c, 0),
    0,
  );
  assert.ok(changes[r.champion] > 0);
});

test("a GM with a bye plays no series in that round and is moved only by the series they played (K 48 by default)", () => {
  const r = results("elo-bye", 3);
  const byeSeat = r.rounds[0].find((s) => s.b === null)!.a;
  const played = r.rounds.flat().filter((s) => s.b !== null && (s.a === byeSeat || s.b === byeSeat));

  const changes = groupRatingChanges(r, () => 1000);

  // Each series between equals moves 24 at K 48.
  const expected = played.reduce((t, s) => t + (s.winner === byeSeat ? 24 : -24), 0);
  assert.equal(changes[byeSeat], expected);
});
