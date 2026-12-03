/**
 * Action: seating up to five players on a five-slot roster (lineup,
 * src/domain/modes/packageDeal.ts; Package Deal's best five and Perfect Team's
 * picks use it): every way of seating them is tried and the one with the least
 * total position penalty is kept. A partial roster leaves the other slots empty.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { lineup } from "@/domain/modes/packageDeal";
import type { Roster } from "@/domain/types";
import { entry, madeUpPlayer } from "../../helpers/draft";

const ids = (roster: Roster) => roster.map((e) => e?.player.id ?? null);

// ── Happy path ────────────────────────────────────────────────────────────────

test("five players handed over out of order are each seated at their own position", () => {
  const [pg, sg, sf, pf, c] = ["PG", "SG", "SF", "PF", "C"].map((p) => madeUpPlayer(80, [p]));

  const roster = lineup([c, pf, sf, sg, pg].map((p) => entry(p)));

  assert.deepEqual(ids(roster), [pg.id, sg.id, sf.id, pf.id, c.id]);
});

test("two players are seated at their own positions, not in the first two slots", () => {
  const c = madeUpPlayer(80, ["C"]);
  const pg = madeUpPlayer(80, ["PG"]);

  const roster = lineup([entry(c), entry(pg)]);

  assert.deepEqual(ids(roster), [pg.id, null, null, null, c.id]);
});

// ── Sad path: not everyone can play where they'd like ─────────────────────────

test("a flexible player gives up his first position to one who can only play there", () => {
  // Seating in hand-over order would put the SF/PF at SF and push the pure SF a slot away.
  const flex = madeUpPlayer(80, ["SF", "PF"]);
  const sfOnly = madeUpPlayer(80, ["SF"]);

  const roster = lineup([entry(flex), entry(sfOnly)]);

  assert.deepEqual(ids(roster), [null, null, sfOnly.id, flex.id, null]);
});

test("with two centers, one plays C and the other the nearest slot, power forward", () => {
  const [pg, sg, sf] = ["PG", "SG", "SF"].map((p) => madeUpPlayer(80, [p]));
  const c1 = madeUpPlayer(80, ["C"]);
  const c2 = madeUpPlayer(80, ["C"]);

  const roster = lineup([c1, c2, pg, sg, sf].map((p) => entry(p)));

  assert.deepEqual(ids(roster).slice(0, 3), [pg.id, sg.id, sf.id]);
  assert.deepEqual(new Set(ids(roster).slice(3)), new Set([c1.id, c2.id]));
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("more than five players: the first five are seated and the rest left off", () => {
  const five = ["PG", "SG", "SF", "PF", "C"].map((p) => madeUpPlayer(80, [p]));
  const extra = madeUpPlayer(99, ["PG"]);

  const roster = lineup([...five, extra].map((p) => entry(p)));

  assert.deepEqual(
    ids(roster),
    five.map((p) => p.id),
  );
});

test("no players gives five empty slots", () => {
  assert.deepEqual(lineup([]), [null, null, null, null, null]);
});
