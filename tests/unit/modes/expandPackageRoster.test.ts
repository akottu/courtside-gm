/** expandPackageRoster: turns a side's three pairs into its best five, cutting the weakest fit. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { settle, submitUserAction } from "@/domain/draft/draft";
import { createPackageDraft, expandPackageRoster } from "@/domain/modes/packageDeal";
import { withSeed } from "@/domain/rng";
import type { Player } from "@/domain/types";
import { entry, madeUpPlayer } from "../../helpers/draft";

/** A finished Package Deal side: each pair as a stand-in entry, with its price. */
function pairs(...list: [Player, Player, number][]) {
  const packages: Record<number, [Player, Player]> = {};
  const roster = list.map(([a, b, paid], i) => {
    const id = 900_000 + i;
    packages[id] = [a, b];
    return entry({ ...a, id, name: `${a.name} + ${b.name}` }, paid);
  });
  return { state: { packages, category: "modern-day" }, roster };
}

test("three pairs become five players in their positions, and the weakest fit is cut", () => {
  const weak = madeUpPlayer(40, ["SF"]);
  const pg = madeUpPlayer(85, ["PG"]);
  const sg = madeUpPlayer(85, ["SG"]);
  const sf = madeUpPlayer(85, ["SF"]);
  const pf = madeUpPlayer(85, ["PF"]);
  const c = madeUpPlayer(85, ["C"]);
  // Pairs handed over out of slot order, so the lineup has to seat them.
  const { state, roster } = pairs([c, weak, 6], [pf, sf, 8], [sg, pg, 5]);
  const { roster: five, cut } = expandPackageRoster(state, roster);
  assert.equal(cut?.player.id, weak.id);
  assert.deepEqual(
    five.map((e) => e?.player.id),
    [pg.id, sg.id, sf.id, pf.id, c.id],
  );
});

test("each pair's price is split across its two players, the odd dollar to the first", () => {
  const players = ["PG", "SG", "SF", "PF", "C", "SF"].map((p, i) => madeUpPlayer(i === 5 ? 40 : 85, [p]));
  const { state, roster } = pairs(
    [players[0], players[1], 7],
    [players[2], players[3], 4],
    [players[4], players[5], 1],
  );
  const { roster: five, cut } = expandPackageRoster(state, roster);
  const paid = new Map([...five, cut].map((e) => [e!.player.id, e!.paid]));
  assert.deepEqual(
    players.map((p) => paid.get(p.id)),
    [4, 3, 2, 2, 1, 0],
  );
});

test("both sides of a played-out Package Deal draft end with five players and one cut", () => {
  const done = withSeed("pd-run", () => {
    let d = createPackageDraft("modern-day", "starter");
    for (let i = 0; i < 40 && d.phase !== "done"; i++) {
      d = settle(submitUserAction(d, { passed: false, amount: d.userBudget > 3 ? 4 : 0 }));
    }
    return d;
  });
  assert.equal(done.phase, "done");
  for (const side of [done.userRoster, done.cpuRoster]) {
    const { roster: five, cut } = expandPackageRoster(done, side);
    assert.equal(five.filter(Boolean).length, 5);
    assert.ok(cut);
    assert.ok(!five.some((e) => e!.player.id === cut.player.id));
  }
});

test("two pairs (four players) are all kept and nobody is cut", () => {
  const ps = ["PG", "SG", "SF", "PF"].map((p) => madeUpPlayer(80, [p]));
  const { state, roster } = pairs([ps[0], ps[1], 2], [ps[2], ps[3], 2]);
  const { roster: four, cut } = expandPackageRoster(state, [...roster, null]);
  assert.equal(cut, null);
  assert.equal(four.filter(Boolean).length, 4);
});

test("exactly five players (two pairs and a single) are all kept and nobody is cut", () => {
  const ps = ["PG", "SG", "SF", "PF", "C"].map((p) => madeUpPlayer(80, [p]));
  const { state, roster } = pairs([ps[0], ps[1], 2], [ps[2], ps[3], 2]);
  const { roster: five, cut } = expandPackageRoster(state, [...roster, entry(ps[4])]);
  assert.equal(cut, null);
  assert.equal(five.filter(Boolean).length, 5);
});

test("an empty roster gives an empty five and no cut", () => {
  const { roster: five, cut } = expandPackageRoster({ packages: {}, category: "modern-day" }, [null, null, null]);
  assert.deepEqual(five, [null, null, null, null, null]);
  assert.equal(cut, null);
});

test("an entry that isn't a pair is kept as one player", () => {
  const solo = madeUpPlayer(80, ["C"]);
  const { roster: five, cut } = expandPackageRoster({ category: "modern-day" }, [entry(solo), null, null]);
  assert.equal(cut, null);
  assert.equal(five[4]?.player.id, solo.id, "the center plays center");
});
