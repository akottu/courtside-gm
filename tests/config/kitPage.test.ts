/**
 * Configuration: the UI kit page (/admin/kit) shows every part in src/components/kit (react-standards §12: a new
 * part goes on the kit page). Not a behavior test.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

test("config: every kit part is listed on the kit page, and every listed part is a kit part", () => {
  const parts = readdirSync(join(process.cwd(), "src/components/kit"))
    .filter((f) => f.endsWith(".tsx"))
    .map((f) => f.replace(/\.tsx$/, ""))
    .sort();
  const page = readFileSync(join(process.cwd(), "src/components/admin/kitParts.tsx"), "utf8");
  const listed = Array.from(page.matchAll(/^    name: "(\w+)",$/gm), (m) => m[1]).sort();
  assert.deepEqual(listed, parts);
});
