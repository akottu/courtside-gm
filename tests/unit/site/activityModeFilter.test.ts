/**
 * Action: an admin filters /admin/activity by mode. /api/admin/activity accepts
 * the filter only if isModeFilter says so (else 400 "Unknown mode."), then
 * modesFor turns it into the saved modes to query (null: every mode).
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { isModeFilter, modesFor, SAVED_MODE_NAMES } from "@/domain/site/activityFeed";

// ── Happy path ────────────────────────────────────────────────────────────────

test("'all' filters nothing", () => {
  assert.equal(modesFor("all"), null);
});

test("'vs-cpu' is Standard games only", () => {
  assert.deepEqual(modesFor("vs-cpu"), ["cpu"]);
});

test("'h2h' is both kinds of 1v1", () => {
  assert.deepEqual(modesFor("h2h"), ["pvp_async", "pvp_live"]);
});

test("'alt', 'vs-cpu' and 'h2h' split every saved mode between them with no overlap", () => {
  const alt = modesFor("alt")!;
  assert.ok(alt.includes("gauntlet") && alt.includes("downhill") && alt.includes("career"));
  const groups = [...alt, ...modesFor("vs-cpu")!, ...modesFor("h2h")!];
  assert.equal(new Set(groups).size, groups.length, "a mode is in two groups");
  assert.deepEqual([...groups].sort(), Object.keys(SAVED_MODE_NAMES).sort());
});

test("one saved mode filters to just that mode", () => {
  assert.deepEqual(modesFor("mystery"), ["mystery"]);
});

test("every group name and saved mode is accepted as a filter", () => {
  for (const f of ["all", "vs-cpu", "h2h", "alt", "downhill", "pvp_live"]) assert.ok(isModeFilter(f), f);
});

// ── Sad path / invalid input ──────────────────────────────────────────────────

test("an unknown mode, an empty one, or the wrong case is refused", () => {
  for (const f of ["nope", "", "CPU", "Gauntlet", " cpu"]) assert.equal(isModeFilter(f), false, JSON.stringify(f));
});

test(
  "names inherited from Object ('toString', 'constructor', '__proto__') are refused as modes",
  { todo: "violations.md: Object built-in names pass as ids" },
  () => {
    for (const f of ["toString", "constructor", "__proto__"]) assert.equal(isModeFilter(f), false, f);
  },
);

test(
  "modesFor: a filter it doesn't know ('nope', '', 'CPU') covers no saved modes, not every mode",
  { todo: "violations.md: modesFor treats an unknown filter as every mode" },
  () => {
    // Today only the route's isModeFilter check stops this; on its own modesFor fails open.
    for (const f of ["nope", "", "CPU"]) assert.deepEqual(modesFor(f), [], JSON.stringify(f));
  },
);
