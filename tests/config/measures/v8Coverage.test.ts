/**
 * Tooling: reading V8's raw coverage back onto the TypeScript (scripts/measures/v8Coverage.ts). Runs a small file
 * through tsx with NODE_V8_COVERAGE, as `scripts/test/run.ts --coverage` runs the tests, and checks which of its
 * functions, branch arms and lines count as covered. Not behavior tests of the game.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, test } from "node:test";
import { codePoints } from "../../../scripts/measures/codePoints";
import { countAt, fileCoverage, fileRun, readRuns } from "../../../scripts/measures/v8Coverage";

const FIXTURE = `export function sign(n: number): string {
  if (n > 0) {
    return "up";
  } else {
    return "down";
  }
}
export function unused(): number {
  return 1;
}
export const pick = (a: boolean) => (a ? "yes" : "no");
`;

describe("raw V8 coverage, read back onto the source", () => {
  const TSX = join(process.cwd(), "node_modules/.bin/tsx");
  let root = "";
  let up = "";
  let both = "";
  /** Runs `code` (which imports the fixture) in its own process, leaving its coverage in `dir`. */
  const run = (name: string, code: string) => {
    const dir = join(root, `cov-${name}`);
    writeFileSync(join(root, `src/${name}.ts`), code);
    const result = spawnSync(TSX, [join(root, `src/${name}.ts`)], { env: { ...process.env, NODE_V8_COVERAGE: dir } });
    assert.equal(result.status, 0, String(result.stderr));
    return dir;
  };
  // Starting state: two processes ran the fixture, one with a positive number and one with a negative.
  before(() => {
    root = mkdtempSync(join(tmpdir(), "courtside-coverage-"));
    mkdirSync(join(root, "src"));
    writeFileSync(join(root, "src/fixture.ts"), FIXTURE);
    mkdirSync(join(root, "lib"));
    writeFileSync(join(root, "lib/outside.ts"), "export const outside = (n: number) => n + 1;\n");
    up = run(
      "up",
      'import { sign, pick } from "./fixture";\nimport { outside } from "../lib/outside";\nsign(1);\npick(outside(1) > 0);\n',
    );
    const down = run("down", 'import { sign } from "./fixture";\nsign(-1);\n');
    both = join(root, "cov-both");
    mkdirSync(both);
    for (const dir of [up, down]) for (const f of readdirSync(dir)) cpSync(join(dir, f), join(both, f));
  });
  after(() => rmSync(root, { recursive: true, force: true }));
  const coverageOf = (dir: string) =>
    fileCoverage(codePoints("src/fixture.ts", FIXTURE), readRuns(root, dir).get("src/fixture.ts")!);

  test("one run: the functions it called, the arms it took and the lines it ran are covered, the rest aren't", () => {
    assert.deepEqual(coverageOf(up), {
      functions: { hit: 2, total: 3 },
      branches: { hit: 2, total: 4 },
      lines: { hit: 3, total: 5 },
    });
  });

  test("two runs: a point either run reached is covered", () => {
    assert.deepEqual(coverageOf(both), {
      functions: { hit: 2, total: 3 },
      branches: { hit: 3, total: 4 },
      lines: { hit: 4, total: 5 },
    });
  });

  test("only files under the root's src/ are read (not lib/outside.ts), by their path from the root", () => {
    assert.deepEqual(Array.from(readRuns(root, up).keys()).sort(), ["src/fixture.ts", "src/up.ts"]);
  });
});

test("a count is read from the innermost range at a position's place in the generated code, on any line", () => {
  // Three generated lines of 10, 10 and 10 characters, each mapped to the same line of the source (column 0).
  const url = "file:///x/src/a.ts";
  const run = fileRun(
    {
      url,
      functions: [
        { ranges: [{ startOffset: 0, endOffset: 33, count: 5 }] },
        // Line 3 starts at offset 22 (10 characters and a newline, twice); this range holds only it.
        { ranges: [{ startOffset: 22, endOffset: 33, count: 0 }] },
      ],
    },
    { lineLengths: [10, 10, 10], data: { version: 3, sources: [url], names: [], mappings: "AAAA;AACA;AACA" } },
  );
  assert.deepEqual(
    [1, 2, 3].map((line) => countAt(run, { line, column: 0 })),
    [5, 5, 0],
  );
});
