// Nominating a player in a Nomination draft (nominate and nominatable,
// src/domain/draft/draft.ts): sides take turns putting a player up for bid,
// and a player who just went unsold waits until everyone else has had a turn.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createModeDraft,
  cpuNominationFor,
  flipPerspective,
  nominate,
  nominatable,
  resolveRound,
  settle,
  startNomination,
  type DraftState,
} from "@/domain/draft/draft";
import { drawPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";
import type { Side } from "@/domain/types";

const fresh = (seed: string, first: Side = "user"): DraftState =>
  withSeed(seed, () =>
    startNomination(
      createModeDraft({ category: "all-decades", pool: drawPool("all-decades"), difficulty: "starter" }),
      first,
    ),
  );

test("the side whose turn it is puts a player up: he's up for bids and the other side nominates next", () => {
  const s = fresh("nom-happy", "user");
  const pick = s.queue[3];

  const next = nominate(s, "user", pick.id);

  assert.equal(next.phase, "bidding");
  assert.equal(next.currentPlayer!.id, pick.id);
  assert.ok(!next.queue.some((p) => p.id === pick.id));
  assert.deepEqual([next.nomination!.next, next.nomination!.by], ["cpu", "user"]);
});

test("a player who just went unsold can't be nominated while anyone else is left", () => {
  const s = fresh("nom-hold", "cpu");
  const held = s.queue[0];
  const holding = { ...s, nomination: { ...s.nomination!, hold: [held.id] } };

  assert.ok(!nominatable(holding).some((p) => p.id === held.id));
  assert.equal(nominate(holding, "cpu", held.id), holding, "refused: nothing changes");
});

test("a player both sides pass on goes unsold and is held back from the next nomination", () => {
  const s = nominate(fresh("nom-pass", "user"), "user", fresh("nom-pass", "user").queue[0].id);
  const id = s.currentPlayer!.id;

  const next = withSeed("nom-pass", () => settle(resolveRound(s, { passed: true }, { passed: true })));

  assert.equal(next.phase, "nominating");
  assert.ok(next.nomination!.hold.includes(id));
  assert.ok(!nominatable(next).some((p) => p.id === id));
});

test("once only unsold players are left, they can be nominated again", () => {
  const s = fresh("nom-hold-last", "user");
  const [a, b] = s.queue;
  const onlyHeld = { ...s, queue: [a, b], nomination: { ...s.nomination!, hold: [a.id, b.id] } };

  const next = nominate(onlyHeld, "user", a.id);

  assert.equal(next.currentPlayer!.id, a.id);
  assert.deepEqual(next.nomination!.hold, [b.id]);
});

test("nominating out of turn changes nothing", () => {
  const s = fresh("nom-turn", "user");

  assert.equal(nominate(s, "cpu", s.queue[0].id), s);
});

test("nominating while a player is already up for bids changes nothing", () => {
  const s = fresh("nom-bidding", "user");
  const bidding = nominate(s, "user", s.queue[0].id);

  assert.equal(nominate(bidding, "cpu", bidding.queue[0].id), bidding);
});

test("nominating a player who isn't in the pool changes nothing", () => {
  const s = fresh("nom-unknown", "user");

  for (const id of [-1, 999_999, Number.NaN]) assert.equal(nominate(s, "user", id), s, `id ${id}`);
});

test("Nomination drafts played to the end alternate nominators and finish with full rosters", () => {
  // Ten drafts: both sides nominate first (k odd / even) and every third round is a mutual pass.
  for (let k = 0; k < 10; k++) {
    let s = fresh(`nom-${k}`, k % 2 ? "user" : "cpu");
    let expected = s.nomination!.next;
    withSeed(`nom-${k}`, () => {
      for (let guard = 0; guard < 200 && s.phase !== "done"; guard++) {
        if (s.phase === "nominating") {
          const side = s.nomination!.next;
          assert.equal(side, expected, `draft ${k}: nominators alternate`);
          const pick = side === "cpu" ? cpuNominationFor(s)! : cpuNominationFor(flipPerspective(s))!;
          s = nominate(s, side, pick.id);
          expected = side === "user" ? "cpu" : "user";
        } else if (s.phase === "bidding") {
          // Lots of mutual passes, to exercise the hold.
          const a = guard % 3 === 0 ? { passed: true as const } : { passed: false as const, amount: guard % 4 };
          const b = guard % 3 === 0 ? { passed: true as const } : { passed: false as const, amount: (guard + 1) % 4 };
          s = settle(resolveRound(s, a, b));
        } else break;
      }
    });
    assert.equal(s.phase, "done", `draft ${k}`);
    assert.ok(s.userRoster.every(Boolean) && s.cpuRoster.every(Boolean), `draft ${k}: rosters full`);
  }
});

test("a sale remembers who nominated him", () => {
  const s = nominate(fresh("nom-by", "user"), "user", fresh("nom-by", "user").queue[2].id);

  const sold = withSeed("nom-by-bids", () =>
    resolveRound(s, { passed: false, amount: 4 }, { passed: false, amount: 1 }),
  );

  assert.equal(sold.history.at(-1)!.nominatedBy, "user");
});
