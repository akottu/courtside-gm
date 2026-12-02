/** isValidPoolId: whether an id (say, from a URL or request) names a playable pool. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { isValidPoolId } from "@/domain/players/pools";
import { DEFAULT_POOL } from "@/domain/types";

test("a pool with a content file is valid", () => {
  assert.equal(isValidPoolId(DEFAULT_POOL), true);
});

test("the Legends meta-pool is valid though it has no file of its own", () => {
  assert.equal(isValidPoolId("legends"), true);
});

test("an unknown id is not valid", () => {
  assert.equal(isValidPoolId("no-such-pool"), false);
});

test("an empty id and a wrong-case id are not valid", () => {
  for (const id of ["", "MODERN-DAY"]) assert.equal(isValidPoolId(id), false, id);
});

test(
  "names every object has (toString, constructor, __proto__) are not valid pool ids",
  { todo: "violations.md: Object built-in names pass as ids" },
  () => {
    for (const id of ["toString", "constructor", "__proto__"]) assert.equal(isValidPoolId(id), false, id);
  },
);
