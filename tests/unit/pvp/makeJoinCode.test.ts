// A match or group's join code (makeJoinCode, src/domain/pvp/pvp.ts; matchServer
// and groupOps): six characters, none that read alike (no 0/O, 1/I/L).
// Sad path: n/a, no refusal case. Invalid input: n/a, rand is Math.random or injected by the caller.
import assert from "node:assert/strict";
import { test } from "node:test";
import { makeJoinCode } from "@/domain/pvp/pvp";
import { random, withSeed } from "@/domain/rng";

test("500 seeded codes are six characters each, from capitals and digits that can't be misread", () => {
  const codes = withSeed("join-codes", () => Array.from({ length: 500 }, () => makeJoinCode(() => random("code"))));

  for (const c of codes) assert.match(c, /^[A-HJKMNP-Z2-9]{6}$/, c);
});

test("every allowed character can come up: 31 across 500 seeded codes", () => {
  const codes = withSeed("join-codes-all", () => Array.from({ length: 500 }, () => makeJoinCode(() => random("code"))));

  assert.equal(new Set(codes.join("")).size, 31);
});

test("the lowest and highest draws give the first and last characters: AAAAAA and 999999", () => {
  assert.equal(
    makeJoinCode(() => 0),
    "AAAAAA",
  );
  assert.equal(
    makeJoinCode(() => 0.999999),
    "999999",
  );
});
