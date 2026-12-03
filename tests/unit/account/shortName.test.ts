/** shortName: a new player's default GM name: first name plus last initial, lower-case. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { shortName } from "@/domain/account/gmName";

test("a first and last name become the first name plus the last initial", () => {
  assert.equal(shortName("Jane Doe"), "janed");
});

test("extra spaces and middle names are ignored", () => {
  assert.equal(shortName("  Jane   Q.   Doe  "), "janed");
});

test("punctuation is dropped from the first name", () => {
  assert.equal(shortName("O'Neal Shaquille"), "oneals");
});

test("a single name with punctuation keeps only its letters and digits", () => {
  assert.equal(shortName("O'Neal"), "oneal");
});

test("a single name is used whole, digits kept", () => {
  assert.equal(shortName("Madonna"), "madonna");
  assert.equal(shortName("LeBron23"), "lebron23");
});

test("a blank name becomes 'gm'", () => {
  assert.equal(shortName(""), "gm");
  assert.equal(shortName("   "), "gm");
});

test(
  "a last name starting with punctuation uses its first letter as the initial",
  { todo: "violations.md: shortName leaves odd characters in the last initial" },
  () => {
    assert.equal(shortName("Jane (Doe)"), "janed");
  },
);

test(
  "a name with no Latin letters still gets a name, not an empty string",
  { todo: 'violations.md: shortName returns "" for a non-Latin name' },
  () => {
    assert.ok(shortName("李小龙").length > 0);
  },
);
