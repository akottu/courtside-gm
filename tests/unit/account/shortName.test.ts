/**
 * shortName: a new player's default GM name (and username): first name plus last initial,
 * lower-case letters and digits, 2 to 24 characters (the profile rules in db/schema/01-profiles.sql).
 */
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

test("a last name starting with punctuation uses its first letter as the initial", () => {
  assert.equal(shortName("Jane (Doe)"), "janed");
});

test("a name with no Latin letters still gets a name, not an empty string", () => {
  assert.equal(shortName("李小龙"), "gm");
});

test("a one-letter name is padded to two characters or more", () => {
  assert.equal(shortName("X"), "xgm");
});

test("a very long first name is cut so the name fits 24 characters, last initial kept", () => {
  const name = shortName("Bartholomewchristophersonsmith Jones");
  assert.equal(name, "bartholomewchristophersj");
  assert.ok(name.length <= 24);
});
