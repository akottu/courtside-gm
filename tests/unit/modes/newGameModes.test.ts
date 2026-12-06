// Which modes the New game screen offers for each opponent (modesFor,
// defaultOpponentFor; src/domain/modes/catalog.ts): Solo gets the runs and the
// daily puzzles; the CPU, a friend and online the 1v1 and group modes playable
// that way; never unbuilt modes.
import assert from "node:assert/strict";
import { test } from "node:test";
import { defaultOpponentFor, MODE_CATALOG, modesFor, type ModeInfo } from "@/domain/modes/catalog";

const ids = (modes: ModeInfo[]) => modes.map((m) => m.id);

const fake = (id: string, kind: ModeInfo["kind"], plays: ModeInfo["plays"], soon = false): ModeInfo => ({
  id,
  name: id,
  emoji: "⭐",
  color: "#fff",
  href: `/${id}`,
  tagline: "",
  kind,
  plays,
  soon,
});

const CATALOG = [
  fake("duel", "1v1", ["CPU", "Online", "Friends"]),
  fake("cpu-only", "1v1", ["CPU"]),
  fake("run", "Solo", ["Solo"]),
  fake("field", "Group", ["CPU", "Online", "Friends"]),
  fake("friends-group", "Group", ["Friends"]),
  fake("puzzle", "Puzzle", ["Puzzle"]),
  fake("later", "1v1", [], true),
];

// ── Happy ────────────────────────────────────────────────────────────

test("solo: the runs and the daily puzzles, nothing played against a GM", () => {
  assert.deepEqual(ids(modesFor("solo", CATALOG)), ["run", "puzzle"]);
});

test("against the CPU: 1v1 modes and group fields that play the CPU, not the solo runs", () => {
  assert.deepEqual(ids(modesFor("cpu", CATALOG)), ["duel", "cpu-only", "field"]);
});

test("with a friend: only the modes friends can play, group-only ones included", () => {
  assert.deepEqual(ids(modesFor("friend", CATALOG)), ["duel", "field", "friends-group"]);
});

test("online: only the modes played online", () => {
  assert.deepEqual(ids(modesFor("online", CATALOG)), ["duel", "field"]);
});

test("the real catalog offers Standard and The Cut every way but Solo, and the runs and puzzles only Solo", () => {
  for (const o of ["cpu", "friend", "online"] as const) {
    assert.ok(ids(modesFor(o)).includes("standard"), o);
    assert.ok(ids(modesFor(o)).includes("group-gauntlet"), o);
    assert.ok(!ids(modesFor(o)).includes("playoff-run"), o);
    assert.ok(!ids(modesFor(o)).includes("higher-lower"), o);
  }
  assert.deepEqual(
    ids(modesFor("solo")),
    MODE_CATALOG.filter((m) => !m.soon && (m.kind === "Solo" || m.kind === "Puzzle")).map((m) => m.id),
  );
  assert.ok(ids(modesFor("solo")).includes("playoff-run"));
  assert.ok(ids(modesFor("solo")).includes("rescue-job"));
  assert.ok(!ids(modesFor("solo")).includes("standard"));
});

test("a run or a puzzle opens Solo by default; any other mode, or none, the CPU", () => {
  assert.equal(defaultOpponentFor(MODE_CATALOG.find((m) => m.id === "gauntlet")), "solo");
  assert.equal(defaultOpponentFor(MODE_CATALOG.find((m) => m.id === "beat-the-number")), "solo");
  assert.equal(defaultOpponentFor(MODE_CATALOG.find((m) => m.id === "blacktop")), "cpu");
  assert.equal(defaultOpponentFor(undefined), "cpu");
});

// ── Sad ──────────────────────────────────────────────────────────────

test("modes not built yet are never offered, and puzzles only Solo", () => {
  for (const o of ["solo", "cpu", "friend", "online"] as const) {
    const offered = modesFor(o);
    assert.ok(
      offered.every((m) => !m.soon && (o === "solo" || m.kind !== "Puzzle")),
      o,
    );
  }
  assert.deepEqual(ids(modesFor("solo", [fake("later-run", "Solo", ["Solo"], true)])), []);
});
