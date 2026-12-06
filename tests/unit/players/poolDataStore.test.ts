/**
 * Action: where the game rules get the pool data (src/domain/players/poolData):
 * the server, tests and scripts read it directly; a browser is handed it once
 * fetched (setPoolData), and falls back to a synchronous fetch if a page asks
 * first (setPoolDataFallback). Each test loads a fresh copy of the module, and a
 * "browser" is a defined global `window`.
 */
import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { POOL_DATA_JSON } from "@/domain/players/poolData.generated";
import { poolDataLoaded, poolEntries, setPoolData, setPoolDataFallback } from "@/domain/players/poolData";

type Store = typeof import("@/domain/players/poolData");
const g = globalThis as { window?: unknown };

/** A fresh copy of the store, as a browser (`window` defined) or the server. */
function fresh(browser: boolean): Store {
  if (browser) g.window = {};
  const path = require.resolve("@/domain/players/poolData");
  delete require.cache[path];
  return require(path) as Store;
}
afterEach(() => {
  delete g.window;
});

const someEntries = (store: Store) => store.poolEntries("all-nba");

// ── Happy ────────────────────────────────────────────────────────────

test("the server has the data without being handed it", () => {
  const store = fresh(false);
  assert.equal(store.poolDataLoaded(), true);
  assert.ok(someEntries(store).length > 0);
});

test("a browser has no data until it's handed the file, then reads pools from it", () => {
  const store = fresh(true);
  assert.equal(store.poolDataLoaded(), false);
  store.setPoolData(POOL_DATA_JSON);
  assert.equal(store.poolDataLoaded(), true);
  delete g.window;
  assert.deepEqual(someEntries(store), someEntries(fresh(false)));
});

test("a browser page that asks before the file arrived gets it through the fallback, once", () => {
  const store = fresh(true);
  let calls = 0;
  store.setPoolDataFallback(() => {
    calls++;
    return POOL_DATA_JSON;
  });
  assert.ok(someEntries(store).length > 0);
  someEntries(store);
  store.poolEntries("hall-of-fame");
  assert.equal(calls, 1);
  assert.equal(store.poolDataLoaded(), true);
});

test("pool ids and whether a pool exists need no data", () => {
  const store = fresh(true);
  assert.ok(store.poolIds().includes("all-nba"));
  assert.equal(store.hasPool("all-nba"), true);
  assert.equal(store.poolDataLoaded(), false, "still not loaded");
});

test("on the server a fallback is never used and the data is read directly", () => {
  setPoolDataFallback(() => {
    throw new Error("a server never fetches the pools");
  });
  assert.equal(poolDataLoaded(), true);
  assert.ok(poolEntries("all-nba").length > 0);
  setPoolData(POOL_DATA_JSON); // a no-op once loaded
  assert.ok(poolEntries("all-nba").length > 0);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a browser with neither the data nor a fallback says so instead of reading nothing", () => {
  const store = fresh(true);
  assert.throws(() => someEntries(store), /pool data hasn't loaded/);
});

// ── Invalid ──────────────────────────────────────────────────────────

test("data handed over a second time is ignored: the first copy stays", () => {
  const store = fresh(true);
  store.setPoolData(POOL_DATA_JSON);
  const before = someEntries(store);
  store.setPoolData(JSON.stringify({ order: [], players: {}, pools: {} }));
  assert.deepEqual(someEntries(store), before);
});

test("an id that's no pool, or not a string, isn't a pool", () => {
  const store = fresh(true);
  for (const id of ["nope", "", "toString", 7 as unknown as string]) assert.equal(store.hasPool(id), false, String(id));
});
