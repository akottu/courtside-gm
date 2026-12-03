// Which modes the New game screen offers for each opponent (modesFor;
// src/domain/modes/catalog.ts): the CPU gets 1v1, solo and group modes; a
// friend and online only the modes playable that way; never puzzles or
// unbuilt modes.
import assert from "node:assert/strict";
import { test } from "node:test";
import { modesFor, type ModeInfo } from "@/domain/modes/catalog";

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

test("against the CPU: 1v1 modes, solo runs and group fields that play the CPU", () => {
  assert.deepEqual(ids(modesFor("cpu", CATALOG)), ["duel", "cpu-only", "run", "field"]);
});

test("with a friend: only the modes friends can play, group-only ones included", () => {
  assert.deepEqual(ids(modesFor("friend", CATALOG)), ["duel", "field", "friends-group"]);
});

test("online: only the modes played online", () => {
  assert.deepEqual(ids(modesFor("online", CATALOG)), ["duel", "field"]);
});

test("the real catalog offers Standard and The Cut every way, and solo runs only vs the CPU", () => {
  for (const o of ["cpu", "friend", "online"] as const) {
    assert.ok(ids(modesFor(o)).includes("standard"), o);
    assert.ok(ids(modesFor(o)).includes("group-gauntlet"), o);
  }
  assert.ok(ids(modesFor("cpu")).includes("playoff-run"));
  assert.ok(!ids(modesFor("friend")).includes("playoff-run"));
});

// ── Sad ──────────────────────────────────────────────────────────────

test("puzzles and modes not built yet are never offered", () => {
  for (const o of ["cpu", "friend", "online"] as const) {
    const offered = modesFor(o);
    assert.ok(
      offered.every((m) => m.kind !== "Puzzle" && !m.soon),
      o,
    );
  }
});
