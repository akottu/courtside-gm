/** createPackageDraft: a Package Deal draft against the CPU: six pairs up for bid, three a side. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { createPackageDraft, pairOf } from "@/domain/modes/packageDeal";
import { getPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";

test("six pairs go up for bid, each a stand-in for two different players from the pool, onto three-slot rosters", () => {
  const d = withSeed("pd", () => createPackageDraft("modern-day", "starter"));
  const inPool = new Set(getPool("modern-day").map((p) => p.id));
  assert.equal(d.pool.length, 6);
  assert.equal(d.userRoster.length, 3);
  assert.equal(d.cpuRoster.length, 3);
  const members = d.pool.flatMap((standIn) => {
    const pair = pairOf(d, standIn.id);
    assert.ok(pair, `${standIn.name} is a pair`);
    assert.equal(standIn.name, `${pair[0].name} + ${pair[1].name}`);
    return pair.map((p) => p.id);
  });
  assert.equal(new Set(members).size, 12, "no player is in two pairs");
  assert.ok(members.every((id) => inPool.has(id)));
});

test("a pair is valued at its two players' average rating, and plays both players' positions", () => {
  const d = withSeed("pd-avg", () => createPackageDraft("modern-day", "starter"));
  for (const standIn of d.pool) {
    const [a, b] = pairOf(d, standIn.id)!;
    assert.equal(standIn.rating, Math.round((a.rating + b.rating) / 2));
    for (const pos of [...a.positions, ...b.positions]) assert.ok(standIn.positions.includes(pos));
  }
});

test("the same seed deals the same pairs", () => {
  const a = withSeed("pd-same", () => createPackageDraft("modern-day", "starter"));
  const b = withSeed("pd-same", () => createPackageDraft("modern-day", "starter"));
  assert.deepEqual(a.packages, b.packages);
});

test("a player id that isn't a pair has no pair", () => {
  const d = withSeed("pd-none", () => createPackageDraft("modern-day", "starter"));
  assert.equal(pairOf(d, getPool("modern-day")[0].id), null);
});

test("an unknown pool id deals no pairs", () => {
  const d = withSeed("pd-bad", () => createPackageDraft("no-such-pool", "starter"));
  assert.deepEqual(d.pool, []);
  assert.equal(d.currentPlayer, null);
});

test("a pool too small for six pairs deals as many pairs as it can", () => {
  assert.equal(getPool("blue-chips").length, 6, "fixture: Blue Chips has six players");
  const d = withSeed("pd-small", () => createPackageDraft("blue-chips", "starter"));
  const all = [...(d.currentPlayer ? [d.currentPlayer] : []), ...d.queue, ...d.pool];
  assert.equal(Object.keys(d.packages ?? {}).length, 3);
  assert.ok(
    all.every((p) => pairOf(d, p.id)),
    "every player up for bid is a pair",
  );
});

test("a draft with no pairs at all finds no pair for any id", () => {
  assert.equal(pairOf({}, 900_000), null);
  assert.equal(pairOf({ packages: undefined }, 900_001), null);
});
