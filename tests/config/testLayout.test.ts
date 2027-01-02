/**
 * Every test lives in the layout from docs/standards/testing-standards.md §8:
 * tests/unit|config|db|ui|api|e2e/<area>/…, never directly in tests/, never in tests/helpers/.
 * `npm test` only runs those directories, so a test file left anywhere else would never run.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = join(process.cwd(), "tests");
const KINDS = ["unit", "config", "db", "ui", "api", "e2e"];

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? files(p) : [relative(ROOT, p)];
  });
}
const isTestFile = (path: string) => /\.test\.(tsx?|mjs)$/.test(path) || path.startsWith("e2e/");

test("no test file sits directly in tests/", () => {
  const atRoot = files(ROOT).filter((f) => !f.includes("/") && isTestFile(f));
  assert.deepEqual(atRoot, []);
});

test("every test file is in a unit, config, db, ui, api or e2e directory, inside an area folder", () => {
  const misplaced = files(ROOT).filter((f) => {
    if (!f.includes("/") || !isTestFile(f)) return false;
    const [kind, ...rest] = f.split("/");
    return !KINDS.includes(kind) || (kind !== "config" && rest.length < 2);
  });
  assert.deepEqual(misplaced, []);
});

test("tests/helpers holds helpers only, no tests", () => {
  assert.deepEqual(
    files(join(ROOT, "helpers")).filter((f) => /\.test\.(tsx?|mjs)$/.test(f)),
    [],
  );
});

// npm test runs many files in one process (scripts/test/run.ts), where a file's
// top-level before() runs before every file's tests and its after() only after all of
// them: every file's database would be open at once (about 250 MB each; 55 files ran a
// 2-core machine out of memory). Inside a describe, they open and close around that
// file's own tests.
test("a test file that opens a database (or other heavy setup) keeps its hooks inside a describe", () => {
  const topLevelHooks = files(ROOT)
    .filter((f) => /^(unit|config|db|ui)\//.test(f) && /\.test\.tsx?$/.test(f))
    .filter((f) => /^(before|after)\(/m.test(readFileSync(join(ROOT, f), "utf8")));
  assert.deepEqual(topLevelHooks, []);
});
