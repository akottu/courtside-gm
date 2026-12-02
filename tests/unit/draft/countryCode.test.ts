/** countryCode: the short code shown for a country group in the International pool. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { countryCode } from "@/domain/draft/chemistry";

test("a known country gets its three-letter code, even when it isn't its first letters", () => {
  assert.equal(countryCode("France"), "FRA");
  assert.equal(countryCode("U.S. Virgin Islands"), "VIR");
});

test("a country with no listed code gets its first three letters, upper-case", () => {
  assert.equal(countryCode("Brazil"), "BRA");
});

test("an empty country name gives an empty code", () => {
  assert.equal(countryCode(""), "");
});
