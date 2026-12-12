/**
 * Configuration: the pool content files, the pool list, the pool groups and the
 * modes' pool sizes agree with each other. Not behavior tests.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { BLACKTOP_POOL_SIZE } from "@/domain/modes/blacktop";
import { GAME_MODES } from "@/domain/modes/modes";
import { POOL_GROUPS } from "@/domain/players/poolGroups";
import { allPoolIds, getPool, isValidPoolId, poolSize } from "@/domain/players/pools";
import { CATEGORIES } from "@/domain/players/categories";
import { THEMES } from "@/domain/progression/dailyThemes";
import { POOL_DISPLAY } from "@/domain/progression/poolUnlocks";
import { DEFAULT_POOL } from "@/domain/types";

test("config: every pool id is valid and has at least a Blacktop pool's worth of distinct players", () => {
  for (const id of allPoolIds()) {
    assert.ok(isValidPoolId(id), id);
    const players = getPool(id);
    assert.ok(players.length >= BLACKTOP_POOL_SIZE, `${id}: ${players.length}`);
    assert.equal(new Set(players.map((p) => p.id)).size, players.length, `${id}: duplicate players`);
    assert.equal(poolSize(id), players.length, id);
  }
});

test("config: every pool player has a country (country chemistry and the International achievement need it)", () => {
  for (const id of allPoolIds()) {
    for (const p of getPool(id)) assert.ok(p.country, `${p.name} in ${id}`);
  }
});

test("config: the default pool is big enough for every head-to-head mode", () => {
  for (const m of GAME_MODES) assert.ok(getPool(DEFAULT_POOL).length >= m.poolSize, m.id);
});

test("config: pool groups list only real pools, each once, and every pool is in a group", () => {
  const listed = POOL_GROUPS.flatMap((g) => g.pools);
  assert.equal(new Set(listed).size, listed.length, "no pool listed twice");
  for (const id of listed) assert.ok(isValidPoolId(id), `${id} is not a pool`);
  for (const id of allPoolIds()) assert.ok(listed.includes(id), `${id} is in no group`);
});

test("config: pool group labels are unique and no group is empty", () => {
  const labels = POOL_GROUPS.map((g) => g.label);
  assert.equal(new Set(labels).size, labels.length);
  for (const g of POOL_GROUPS) assert.ok(g.pools.length > 0, g.label);
});

test("config: each pool group holds a multiple of six pools, so the pickers' rows of three (or two) come out full", () => {
  for (const g of POOL_GROUPS) assert.equal(g.pools.length % 6, 0, `${g.label}: ${g.pools.length} pools`);
});

test("config: there are at most eight pool groups, so the group tabs fit in two rows of four", () => {
  assert.ok(POOL_GROUPS.length <= 8, `${POOL_GROUPS.length} groups`);
});

test("config: every pool id has a declared name in CATEGORIES, THEMES or POOL_DISPLAY (not the title-cased fallback)", () => {
  for (const id of allPoolIds()) {
    const declared =
      CATEGORIES.some((c) => c.id === id) || THEMES.some((t) => t.id === id) || Boolean(POOL_DISPLAY[id]);
    assert.ok(declared, `${id} has no declared name`);
  }
});

test("config: a 99 is the best season of its year, so no season has two players rated 99", () => {
  const byYear = new Map<number, Set<string>>();
  for (const id of allPoolIds()) {
    for (const p of getPool(id)) {
      if (p.rating !== 99 || p.season === undefined) continue;
      byYear.set(p.season, (byYear.get(p.season) ?? new Set()).add(p.name));
    }
  }
  assert.ok(byYear.size > 0, "pools have 99s");
  byYear.forEach((names, season) => assert.equal(names.size, 1, `${season}: ${Array.from(names).join(", ")}`));
});
