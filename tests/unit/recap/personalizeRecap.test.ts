// Putting the opponent's name into a template recap for a head-to-head match (personalizeRecap):
// every "the CPU" becomes who you played.
import { test } from "node:test";
import assert from "node:assert/strict";
import { personalizeRecap } from "@/domain/pvp/pvp";

// ── Happy ────────────────────────────────────────────────────────────

test("every form of 'the CPU' is replaced by the opponent's name", () => {
  assert.equal(
    personalizeRecap(
      "The CPU took Game 1. The CPU's bench was deep, the CPU's guards ran. Then the CPU folded to CPU pressure.",
      "Alex K.",
    ),
    "Alex K. took Game 1. Alex K.'s bench was deep, Alex K.'s guards ran. Then Alex K. folded to Alex K. pressure.",
  );
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a recap that never mentions the CPU is left unchanged", () => {
  const text = "Rose leads the sweep\nChicago never trailed.";
  assert.equal(personalizeRecap(text, "Alex K."), text);
});

test("CPU inside a longer word is not replaced", () => {
  assert.equal(personalizeRecap("CPUs and GPUCPU stay.", "Alex K."), "CPUs and GPUCPU stay.");
});

// ── Invalid input ────────────────────────────────────────────────────

test(
  "an opponent whose name contains CPU appears once, as written",
  { todo: "violations.md: Head-to-head recaps mangle some opponent names" },
  () => {
    assert.equal(personalizeRecap("The CPU took Game 1.", "CPU Slayer"), "CPU Slayer took Game 1.");
  },
);

test(
  "an opponent name with $ characters is inserted exactly as written",
  { todo: "violations.md: Head-to-head recaps mangle some opponent names" },
  () => {
    assert.equal(personalizeRecap("The CPU took Game 1.", "Cash $$ Money"), "Cash $$ Money took Game 1.");
    assert.equal(personalizeRecap("The CPU took Game 1.", "Big $& Energy"), "Big $& Energy took Game 1.");
  },
);
