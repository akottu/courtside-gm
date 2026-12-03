/**
 * Action: a whole pool is expanded from the compact data (decodePool, called by
 * poolEntries the first time a pool is used): every entry, in file order.
 *
 * Sad path: a pool the data doesn't have is empty. Invalid input: none, the
 * compact data is generated, and poolEntries asks only for pools hasPool knows.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { decodeEntry, decodePool, encodePools, type CompactPools } from "@/domain/players/poolCodec";
import { madeUpEntry } from "../../helpers/coreProgression";

const files = {
  a: [
    madeUpEntry("a", { playerId: 1, name: "One" }),
    madeUpEntry("a", { playerId: 2, name: "Two", team: "Nets" }),
    madeUpEntry("a", { playerId: 3, name: "Three", rating: 70 }),
  ],
};
const DATA: CompactPools = encodePools(["a"], files);

// ── Happy path ────────────────────────────────────────────────────────────────

test("a pool is every one of its entries, decoded, in file order", () => {
  const out = decodePool(DATA, "a");
  assert.deepEqual(
    out,
    DATA.pools.a.map((e) => decodeEntry(DATA, "a", e)),
  );
  assert.deepEqual(
    out.map((e) => e.playerId),
    [1, 2, 3],
  );
});

test("a pool decodes back to exactly its file", () => {
  assert.deepEqual(decodePool(DATA, "a"), files.a);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("a pool the data doesn't have is empty", () => {
  assert.deepEqual(decodePool(DATA, "b"), []);
});
