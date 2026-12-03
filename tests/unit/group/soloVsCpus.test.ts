/**
 * Action: whether a group is The Cut against CPUs (soloVsCpus,
 * src/domain/pvp/groupGauntlet.ts): one person and only CPUs at the table.
 * Only then does the server hand the browser the round's seed (gauntlet_play),
 * since the seed shows the CPUs' bids; and the back button leads to /the-cut.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { soloVsCpus } from "@/domain/pvp/groupGauntlet";

const seat = (cpu: boolean) => ({ cpu });
const cpus = (n: number) => Array.from({ length: n }, () => seat(true));

// ── Happy path ────────────────────────────────────────────────────────────────

test("one person and seven CPUs is The Cut against CPUs", () => {
  assert.equal(soloVsCpus({ players: [seat(false), ...cpus(7)] }), true);
});

test("one person and a single CPU counts too, wherever the person sits", () => {
  assert.equal(soloVsCpus({ players: [seat(true), seat(false)] }), true);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("two people at the table, with or without CPUs, isn't", () => {
  assert.equal(soloVsCpus({ players: [seat(false), seat(false), seat(true)] }), false);
  assert.equal(soloVsCpus({ players: [seat(false), seat(false)] }), false);
});

test("a person alone, or CPUs alone, isn't", () => {
  assert.equal(soloVsCpus({ players: [seat(false)] }), false);
  assert.equal(soloVsCpus({ players: cpus(8) }), false);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("no game state (null or undefined) or no seats isn't", () => {
  assert.equal(soloVsCpus(null), false);
  assert.equal(soloVsCpus(undefined), false);
  assert.equal(soloVsCpus({ players: [] }), false);
});
