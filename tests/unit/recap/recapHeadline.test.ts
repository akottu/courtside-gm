/** splitRecap: a stored recap's headline (a short first line) and its story. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { splitRecap } from "@/domain/recap/recapShared";

const STORY = { headline: "Dynasty Denied", body: "The story." };

test("a short first line is the headline and the rest is the story", () => {
  assert.deepEqual(splitRecap("Dynasty Denied\nThe story."), STORY);
});

test("markdown, a 'Headline:' label and quotes are cleaned off the headline", () => {
  assert.deepEqual(splitRecap("## Dynasty Denied\nThe story."), STORY);
  assert.deepEqual(splitRecap("**Dynasty Denied**\nThe story."), STORY);
  assert.deepEqual(splitRecap('Headline: "Dynasty Denied"\nThe story.'), STORY);
});

test("whitespace around the headline and story is trimmed", () => {
  assert.deepEqual(splitRecap("  Dynasty Denied  \n\n  The story.  "), STORY);
});

test("blank lines before the headline are skipped", () => {
  assert.deepEqual(splitRecap("\n\nDynasty Denied\nThe story."), STORY);
});

test("an old one-paragraph recap has no headline", () => {
  assert.deepEqual(splitRecap("Just one paragraph."), { headline: null, body: "Just one paragraph." });
});

test("a first line that is a sentence is not a headline", () => {
  assert.deepEqual(splitRecap("They won it all.\nMore."), { headline: null, body: "They won it all.\nMore." });
});

test("a first line of ten words or more is not a headline", () => {
  assert.equal(splitRecap("one two three four five six seven eight nine ten\nBody").headline, null);
  assert.equal(
    splitRecap("one two three four five six seven eight nine\nBody").headline,
    "one two three four five six seven eight nine",
  );
});

test("a single line followed by blank lines is not a headline", () => {
  assert.equal(splitRecap("Headline only\n   ").headline, null);
});

test("empty text gives no headline and an empty story", () => {
  assert.deepEqual(splitRecap(""), { headline: null, body: "" });
});
