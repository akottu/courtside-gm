// Searching the pools by player (poolHasPlayer, src/domain/players/pools.ts;
// the pool search on /play/cpu): a pool matches when one of its players' names
// contains the search, in any case; searches under PLAYER_SEARCH_MIN letters
// match no players, so short searches stay about pool names. A curly apostrophe
// (what phone keyboards type) matches a straight one (searchText).
import assert from "node:assert/strict";
import { test } from "node:test";
import { PLAYER_SEARCH_MIN, getPoolEntries, poolHasPlayer, searchText } from "@/domain/players/pools";

// ── Happy ────────────────────────────────────────────────────────────

test("a player's full name finds the pool he's in", () => {
  assert.ok(poolHasPlayer("thunder-legends", "Kevin Durant"));
});

test("any part of his name, in any case, with spaces around it, finds him", () => {
  assert.ok(poolHasPlayer("thunder-legends", "payton"), "a SuperSonic is a Thunder legend");
  assert.ok(poolHasPlayer("thunder-legends", "  DURANT "));
});

test("the Legends pool searches the pools it's made of", () => {
  const name = getPoolEntries("international").find((e) => e.name.includes("Olajuwon"))?.name;
  assert.ok(name, "fixture: Hakeem is in International");
  assert.ok(poolHasPlayer("legends", "olajuwon"));
});

test("a curly apostrophe (’ or ‘) finds the player whose name has a straight one", () => {
  const name = getPoolEntries("2020s-stars").find((e) => e.name.includes("De'Aaron"))?.name;
  assert.ok(name, "fixture: De'Aaron Fox is in 2020s Stars");
  assert.ok(poolHasPlayer("2020s-stars", "De’Aaron"));
  assert.ok(poolHasPlayer("2020s-stars", "de‘aaron"));
});

test("searchText lowercases, trims and straightens apostrophes", () => {
  assert.equal(searchText("  De’Aaron‘s "), "de'aaron's");
});

test("searchText leaves other quote marks and accents alone (only apostrophes are folded)", () => {
  assert.equal(searchText("“Big” Jokić"), "“big” jokić");
});

test("searchText of blank or whitespace-only text is empty", () => {
  assert.equal(searchText(""), "");
  assert.equal(searchText(" \t\n "), "");
});

test("exactly the minimum number of letters searches players", () => {
  const q = "Durant".slice(0, PLAYER_SEARCH_MIN);
  assert.ok(poolHasPlayer("thunder-legends", q));
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a player not in the pool doesn't match it", () => {
  assert.equal(poolHasPlayer("raptors-legends", "Kareem"), false);
});

test("a search one letter short of the minimum matches no players", () => {
  assert.equal(poolHasPlayer("thunder-legends", "Durant".slice(0, PLAYER_SEARCH_MIN - 1)), false);
});

// ── Invalid input ────────────────────────────────────────────────────

test("blank and whitespace-only searches match nothing", () => {
  assert.equal(poolHasPlayer("thunder-legends", ""), false);
  assert.equal(poolHasPlayer("thunder-legends", "      "), false);
});

test("a pool that doesn't exist matches nothing", () => {
  assert.equal(poolHasPlayer("no-such-pool", "Durant"), false);
});
