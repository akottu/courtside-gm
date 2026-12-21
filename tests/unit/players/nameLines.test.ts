// A name as a seat card's two lines on desktop (nameLines in src/domain/types): the first word, then the rest, so
// every card is the same height whatever the name.
import assert from "node:assert/strict";
import { test } from "node:test";
import { nameLines } from "@/domain/types";

// ── Happy ───────────────────────────────────────────────────────────

test("first name on the first line, everything after it on the second", () => {
  assert.deepEqual(nameLines("Dave DeBusschere"), { first: "Dave", rest: "DeBusschere" });
  assert.deepEqual(nameLines("Otto Porter Jr."), { first: "Otto", rest: "Porter Jr." });
  assert.deepEqual(nameLines("Karl-Anthony Towns"), { first: "Karl-Anthony", rest: "Towns" });
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a one-word name sits on the second line, the first left empty", () => {
  assert.deepEqual(nameLines("Nenê"), { first: "", rest: "Nenê" });
});

// ── Invalid ─────────────────────────────────────────────────────────

test("extra spaces don't make empty words, and an empty name is two empty lines", () => {
  assert.deepEqual(nameLines("  Magic   Johnson "), { first: "Magic", rest: "Johnson" });
  assert.deepEqual(nameLines(""), { first: "", rest: "" });
});
