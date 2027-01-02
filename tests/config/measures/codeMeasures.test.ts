/**
 * Tooling: the measures read from the code (scripts/measures/codeMeasures.ts): oversized files, lint exceptions,
 * open violations. Not behavior tests of the game.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  actionsMissingAPath,
  disableComments,
  openViolations,
  oversizedFiles,
} from "../../../scripts/measures/codeMeasures";
import { kitExceptionFiles, layerExceptionFiles } from "../../../scripts/measures/kitClasses";

const lines = (n: number) => "x\n".repeat(n);

test("a component over 250 lines, a page over 300 and any file over 400 are oversized; at the limit they aren't", () => {
  const sources = [
    { path: "src/components/a/Big.tsx", text: lines(251) },
    { path: "src/components/a/Fits.tsx", text: lines(250) },
    { path: "src/app/x/page.tsx", text: lines(301) },
    { path: "src/app/y/page.tsx", text: lines(300) },
    { path: "src/domain/z.ts", text: lines(401) },
    { path: "src/components/a/helpers.ts", text: lines(300) },
  ];
  assert.deepEqual(oversizedFiles(sources), {
    components: ["src/components/a/Big.tsx"],
    pages: ["src/app/x/page.tsx"],
    files: ["src/domain/z.ts"],
  });
});

test("layer exceptions are the files an import-rule override names one by one, not its globs or the kit's list", () => {
  const eslintrc = JSON.stringify({
    overrides: [
      { files: ["src/data/**"], rules: { "@typescript-eslint/no-restricted-imports": ["error"] } },
      {
        files: ["src/components/home/A.tsx", "src/app/\\(site\\)/page.tsx"],
        rules: { "@typescript-eslint/no-restricted-imports": ["error"] },
      },
      { files: ["src/components/home/B.tsx"], rules: { "no-restricted-syntax": "off" } },
      {},
    ],
  });
  assert.deepEqual(layerExceptionFiles(eslintrc), ["src/components/home/A.tsx", "src/app/\\(site\\)/page.tsx"]);
  assert.deepEqual(kitExceptionFiles(eslintrc), ["src/components/home/B.tsx"]);
});

test("open violations are the unticked items; ticked ones and other lines don't count", () => {
  const doc = "- [ ] **Open one.**\n- [x] ~~Done.~~\n  - [ ] indented note\n- [ ] **Open two.**\n";
  assert.equal(openViolations(doc), 2);
});

test("each eslint-disable comment counts, line and block forms alike", () => {
  const code = "// eslint-disable-next-line x\na();\n/* eslint-disable y */\n";
  assert.equal(disableComments(code), 2);
});

test("actions missing a path are read from the inventory's summary; a summary that isn't there is a broken count", () => {
  const summary =
    "# Test inventory\n\n**1209 actions: 1094 have all three paths, 115 are missing at least one, 0 are unreviewed.**\n";
  assert.equal(actionsMissingAPath(summary), 115);
  assert.ok(Number.isNaN(actionsMissingAPath("# Test inventory\n")));
});
