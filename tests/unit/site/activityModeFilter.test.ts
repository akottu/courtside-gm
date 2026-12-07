/**
 * Action: an admin filters /admin/activity by mode. /api/admin/activity accepts
 * the filter only if isModeFilter says so (else 400 "Unknown mode."), then
 * sourcesFor says where that filter's plays are stored: games rows (which
 * modes), the daily puzzle tables, and finished group games.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { MODE_CATALOG } from "@/domain/modes/catalog";
import {
  isModeFilter,
  MODE_GROUPS,
  PUZZLE_SOURCES,
  SINGLE_MODE_FILTERS,
  savedModeName,
  sourcesFor,
} from "@/domain/site/activityFeed";

// ── Happy path ────────────────────────────────────────────────────────────────

test("'all' reads every games mode, every daily puzzle and every group game", () => {
  assert.deepEqual(sourcesFor("all"), { games: null, puzzles: [...PUZZLE_SOURCES], groups: null });
});

test("'vs-cpu' is Standard games only; 'h2h' both kinds of 1v1; 'alt' every other games mode", () => {
  assert.deepEqual(sourcesFor("vs-cpu"), { games: { in: ["cpu"] }, puzzles: [], groups: [] });
  assert.deepEqual(sourcesFor("h2h"), { games: { in: ["pvp_async", "pvp_live"] }, puzzles: [], groups: [] });
  assert.deepEqual(sourcesFor("alt"), { games: { notIn: ["cpu", "pvp_async", "pvp_live"] }, puzzles: [], groups: [] });
});

test("'puzzles' is the four puzzle tables and nothing else; 'groups' every group game and nothing else", () => {
  assert.deepEqual(sourcesFor("puzzles"), { games: "none", puzzles: [...PUZZLE_SOURCES], groups: [] });
  assert.deepEqual(sourcesFor("groups"), { games: "none", puzzles: [], groups: null });
});

test("a puzzle reads its own table; a group-only mode its group games; Playoff Run both its games rows and its groups", () => {
  assert.deepEqual(sourcesFor("higher-lower"), { games: "none", puzzles: ["higher-lower"], groups: [] });
  assert.deepEqual(sourcesFor("group-gauntlet"), { games: "none", puzzles: [], groups: ["gauntlet"] });
  assert.deepEqual(sourcesFor("tag-team"), { games: "none", puzzles: [], groups: ["tag-team"] });
  assert.deepEqual(sourcesFor("playoff-run"), {
    games: { in: ["playoff-run"] },
    puzzles: [],
    groups: ["playoff-run"],
  });
});

test("a draft mode reads its own games rows, Standard including its 1v1 games", () => {
  assert.deepEqual(sourcesFor("cinderella"), { games: { in: ["cinderella"] }, puzzles: [], groups: [] });
  assert.deepEqual(sourcesFor("standard"), {
    games: { in: ["cpu", "pvp_async", "pvp_live"] },
    puzzles: [],
    groups: [],
  });
});

test("every mode in the catalog is a filter that reads somewhere, and has a name in the feed", () => {
  // A new mode is covered without a change: it reads games rows under its own id unless listed as a puzzle or group.
  for (const m of MODE_CATALOG) {
    const s = sourcesFor(m.id);
    assert.ok(s, m.id);
    const reads = s.games !== "none" || s.puzzles.length > 0 || s.groups === null || s.groups.length > 0;
    assert.ok(reads, `${m.id} reads nothing`);
    assert.equal(savedModeName(m.id), m.name);
  }
  assert.deepEqual(
    SINGLE_MODE_FILTERS.map((f) => f.id),
    MODE_CATALOG.map((m) => m.id),
  );
});

test("every Puzzle in the catalog reads a puzzle table, and every Group-only mode reads group games", () => {
  // A new puzzle or group mode keeps its plays somewhere other than games rows: list it, or this fails.
  for (const m of MODE_CATALOG.filter((x) => x.kind === "Puzzle"))
    assert.deepEqual(sourcesFor(m.id)?.puzzles, [m.id], m.id);
  for (const m of MODE_CATALOG.filter((x) => x.kind === "Group"))
    assert.ok((sourcesFor(m.id)?.groups ?? []).length > 0, m.id);
});

test("every group in the filter and the old saved ids (cpu, pvp_live) are accepted", () => {
  for (const g of MODE_GROUPS) assert.ok(isModeFilter(g.id), g.id);
  for (const f of ["cpu", "pvp_async", "pvp_live", "downhill"]) assert.ok(isModeFilter(f), f);
});

// ── Sad path / invalid input ──────────────────────────────────────────────────

test("an unknown mode, an empty one, or the wrong case is refused, and reads nothing", () => {
  for (const f of ["nope", "", "CPU", "Gauntlet", " cpu"]) {
    assert.equal(isModeFilter(f), false, JSON.stringify(f));
    assert.equal(sourcesFor(f), null, JSON.stringify(f));
  }
});

test("names inherited from Object ('toString', 'constructor', '__proto__') are refused as modes", () => {
  for (const f of ["toString", "constructor", "__proto__"]) assert.equal(isModeFilter(f), false, f);
});

test("a group game's mode is named for the feed; an id nobody knows is shown as stored", () => {
  assert.equal(savedModeName("group:gauntlet"), "The Cut");
  assert.equal(savedModeName("group:sealed-list"), "Sealed List");
  assert.equal(savedModeName("group:playoff-run"), "Playoff Run (group)");
  assert.equal(savedModeName("pvp_live"), "1v1 (live)");
  assert.equal(savedModeName("some-new-thing"), "some-new-thing");
});
