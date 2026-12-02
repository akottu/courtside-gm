/**
 * Every test lives in the layout from docs/standards/testing-standards.md §8:
 * tests/unit|config|db|api|e2e/<area>/…, never directly in tests/, never in tests/helpers/.
 * `npm test` only runs those directories, so a test file left anywhere else would never run.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = join(process.cwd(), "tests");
const KINDS = ["unit", "config", "db", "api", "e2e"];

/** Still at the top of tests/, moved in Chunk 3 (API tests onto the local stack). Must shrink to nothing. */
const NOT_YET_MOVED = new Set(["apiGuards.test.ts", "apiRoutes.test.ts"]);

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? files(p) : [relative(ROOT, p)];
  });
}
const isTestFile = (path: string) => /\.test\.(ts|mjs)$/.test(path) || path.startsWith("e2e/");

test("no test file sits directly in tests/ (except the ones still being moved)", () => {
  const atRoot = files(ROOT).filter((f) => !f.includes("/") && isTestFile(f) && !NOT_YET_MOVED.has(f));
  assert.deepEqual(atRoot, []);
});

test("every test file is in a unit, config, db, api or e2e directory, inside an area folder", () => {
  const misplaced = files(ROOT).filter((f) => {
    if (!f.includes("/") || !isTestFile(f)) return false;
    const [kind, ...rest] = f.split("/");
    return !KINDS.includes(kind) || (kind !== "config" && rest.length < 2);
  });
  assert.deepEqual(misplaced, []);
});

test("tests/helpers holds helpers only, no tests", () => {
  assert.deepEqual(
    files(join(ROOT, "helpers")).filter((f) => /\.test\.(ts|mjs)$/.test(f)),
    [],
  );
});
