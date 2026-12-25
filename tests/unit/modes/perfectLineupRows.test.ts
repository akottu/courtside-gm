/**
 * Bug (Dec 25 2026): Perfect Team's lineup sometimes showed extra "PF Open" rows. An open seat was keyed by its
 * seat number and a player by his id, and ids are small numbers too (Kareem Abdul-Jabbar's is 3), so with PF
 * (seat 3) open and Kareem picked two rows shared a key and React left stale rows behind.
 * Action: the lineup's rows (lineupRowKey over perfectBreakdown's roster, as PerfectLineup lists them) each get
 * their own key, whoever is picked.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { lineupRowKey } from "@/components/modes/lineupRowKey";
import { perfectBreakdown, pricePool } from "@/domain/modes/perfectTeam";
import players from "@/content/players.json";
import type { Player } from "@/domain/types";

const ALL = players as unknown as Player[];
const keysFor = (ids: number[]) => {
  const picks = pricePool(ALL.filter((p) => ids.includes(p.id as unknown as number)));
  return perfectBreakdown(picks, "all").roster.map((entry, seat) => lineupRowKey(entry, seat));
};

// ── Happy path ────────────────────────────────────────────────────────────────

test("a full five lists five rows, each with its own key", () => {
  const five = ALL.filter((p, i, a) => a.findIndex((q) => q.name === p.name) === i).slice(0, 5);
  const keys = keysFor(five.map((p) => p.id as unknown as number));
  assert.equal(keys.length, 5);
  assert.equal(new Set(keys).size, 5, keys.join(", "));
});

// ── Sad path (the bug) ────────────────────────────────────────────────────────

test("a player whose id is a seat number, picked while that seat is open, doesn't share its key", () => {
  for (const id of [0, 1, 2, 3, 4]) {
    const keys = keysFor([id]);
    assert.equal(new Set(keys).size, 5, `one pick (id ${id}): no two rows share a key (${keys.join(", ")})`);
  }
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("no picks at all: five open seats, five different keys", () => {
  const keys = keysFor([]);
  assert.equal(keys.length, 5);
  assert.equal(new Set(keys).size, 5);
});
