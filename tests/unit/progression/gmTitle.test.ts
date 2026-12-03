// Reading the AI's GM title answer (parseGmTitle): a 1-4 word title on the first line and an optional
// short reason on the second, refusing anything that reads like the model's reasoning.
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseGmTitle } from "@/domain/progression/parseGmTitle";

// ── Happy ────────────────────────────────────────────────────────────

test("a title line and a reason line are both kept", () => {
  assert.deepEqual(parseGmTitle("The Architect\nBuilt a dynasty through shrewd trades."), {
    parsedTitle: "The Architect",
    parsedReason: "Built a dynasty through shrewd trades.",
  });
});

test("a title with no reason line has a null reason", () => {
  assert.deepEqual(parseGmTitle("The Professor"), { parsedTitle: "The Professor", parsedReason: null });
});

test("surrounding whitespace, blank lines and quotes around the title are removed", () => {
  const r = parseGmTitle('\n   "Showtime Maestro"   \n\n  loves fast breaks and flashy guards  \n');
  assert.equal(r.parsedTitle, "Showtime Maestro");
  assert.equal(r.parsedReason, "Loves fast breaks and flashy guards.");
});

test("wrapping quotes and a trailing period around the title are all removed", () => {
  assert.equal(parseGmTitle('"The Architect."').parsedTitle, "The Architect");
  assert.equal(parseGmTitle("'Trade Machine'").parsedTitle, "Trade Machine");
});

test("a long first line keeps the whole title before the comma, dash, colon or period", () => {
  const reasoning = "because he built a dynasty through shrewd trades and patience";
  assert.equal(parseGmTitle(`The Architect, ${reasoning}`).parsedTitle, "The Architect");
  assert.equal(parseGmTitle(`The Architect - ${reasoning}`).parsedTitle, "The Architect");
  assert.equal(parseGmTitle(`The Architect: ${reasoning}`).parsedTitle, "The Architect");
  assert.equal(parseGmTitle(`Trade Machine. ${reasoning}`).parsedTitle, "Trade Machine");
});

test("a leading 'Because' is dropped from the reason, which is capitalised and ends with a period", () => {
  assert.equal(
    parseGmTitle("Big Man Whisperer\nbecause he always drafts centers").parsedReason,
    "He always drafts centers.",
  );
});

test("a reason that already ends with ! keeps it", () => {
  assert.equal(parseGmTitle("Mr. Clutch\nWins every close series!").parsedReason, "Wins every close series!");
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a title of more than four words gives no title", () => {
  assert.deepEqual(parseGmTitle("One Two Three Four Five"), { parsedTitle: null, parsedReason: null });
});

test("a long first line with no mark after a short title gives no title rather than a fragment", () => {
  assert.equal(parseGmTitle("The Architect because he built a dynasty through trades").parsedTitle, null);
  assert.deepEqual(parseGmTitle("here is my reasoning about this general manager's habits"), {
    parsedTitle: null,
    parsedReason: null,
  });
});

test("a reason of five characters or fewer is dropped; six characters is kept", () => {
  assert.equal(parseGmTitle("The Professor\nok").parsedReason, null);
  assert.equal(parseGmTitle("The Professor\nGreat").parsedReason, null);
  assert.equal(parseGmTitle("The Professor\nGreats").parsedReason, "Greats.");
});

test("a first line of 4 words or fewer is a title up to 30 characters; over 30 with no mark gives no title", () => {
  assert.equal(parseGmTitle("Architect Of Modern Basketball").parsedTitle, "Architect Of Modern Basketball"); // 30
  assert.equal(parseGmTitle("Architects Of Modern Basketball").parsedTitle, null); // 31
  assert.equal(parseGmTitle("Extraordinarily Unconventional Mastermind").parsedTitle, null); // 41
});

test("a reason that reads like the model talking about itself is dropped", () => {
  assert.equal(parseGmTitle("The Professor\nI chose this because of the picks.").parsedReason, null);
});

test("a reason that repeats the title is dropped", () => {
  assert.equal(parseGmTitle("The Professor\nThe Professor fits this GM well.").parsedReason, null);
});

test("a reason over 20 words is dropped, even when short in characters", () => {
  // 21 words, 41 characters.
  assert.equal(parseGmTitle(`The Professor\n${"a ".repeat(21)}`).parsedReason, null);
});

test("a reason over 100 characters is dropped, even in few words", () => {
  assert.equal(parseGmTitle(`The Professor\n${"Unbelievably".repeat(9)} drafts`).parsedReason, null);
});

// ── Invalid input ────────────────────────────────────────────────────

test("empty or blank text gives no title and no reason", () => {
  for (const raw of ["", "   \n  ", "  \n \n"]) {
    assert.deepEqual(parseGmTitle(raw), { parsedTitle: null, parsedReason: null }, JSON.stringify(raw));
  }
});

test("a first line of only quotes and periods gives no title", () => {
  assert.deepEqual(parseGmTitle(`"..."\nA fine reason here.`), { parsedTitle: null, parsedReason: null });
});
