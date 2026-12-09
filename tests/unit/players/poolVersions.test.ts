/**
 * poolVersions: every version a pool has of every player, as the pool lists
 * (Pool sheet, /pools/[id]): "2023 Jokic" and "2025 Jokic" are two rows, best
 * first. The Legends meta-pool lists the one version a draft deals.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { poolVersions } from "@/domain/players/pools";
import { poolEntries } from "@/domain/players/poolData";

const key = (p: { id?: number; playerId?: number; season?: number }) => `${p.id ?? p.playerId}@${p.season ?? ""}`;

test("a pool with two seasons of a player lists both, each with its own rating, season and team", () => {
  const entries = poolEntries("one-team");
  const listed = poolVersions("one-team");
  assert.equal(listed.length, entries.length, "one row per entry");
  assert.deepEqual(new Set(listed.map(key)), new Set(entries.map(key)));
  for (const e of entries) {
    const p = listed.find((x) => key(x) === key(e))!;
    assert.equal(p.rating, e.rating, `${e.name} ${e.season}`);
    assert.equal(p.teams[0], e.team, `${e.name} ${e.season}`);
  }
  // Jokic is there twice, a 99 and a 97.
  const jokic = listed.filter((p) => p.name === "Nikola Jokic");
  assert.equal(jokic.length, 2);
  assert.notEqual(jokic[0].season, jokic[1].season);
});

test("the list runs best first, ties by the earlier season, then by name", () => {
  const listed = poolVersions("one-team");
  for (let i = 1; i < listed.length; i++) {
    const [a, b] = [listed[i - 1], listed[i]];
    const inOrder =
      a.rating > b.rating ||
      (a.rating === b.rating &&
        ((a.season ?? 0) < (b.season ?? 0) || ((a.season ?? 0) === (b.season ?? 0) && a.name <= b.name)));
    assert.ok(inOrder, `${a.name} ${a.season} (${a.rating}) before ${b.name} ${b.season} (${b.rating})`);
  }
});

test("a pool with one version a player lists each player once", () => {
  const entries = poolEntries("modern-day");
  const listed = poolVersions("modern-day");
  assert.equal(listed.length, entries.length);
  assert.equal(new Set(listed.map((p) => p.id)).size, listed.length);
});

test("the Legends meta-pool lists one version a player, the one its draft deals", () => {
  const listed = poolVersions("legends");
  assert.ok(listed.length > 0);
  assert.equal(new Set(listed.map((p) => p.id)).size, listed.length);
});

test("an unknown pool lists no one", () => {
  assert.deepEqual(poolVersions("no-such-pool"), []);
  assert.deepEqual(poolVersions(""), []);
});
