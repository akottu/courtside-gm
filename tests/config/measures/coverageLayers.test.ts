/**
 * Tooling: coverage per layer over every source file (scripts/measures/coverage.ts): a file no test loads counts
 * in full, as uncovered, so coverage can't look better by leaving files untested. Not behavior tests of the game.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { isMeasuredSource, layerCoverage, layerOf } from "../../../scripts/measures/coverage";

test("API routes are their own layer, apart from the pages around them", () => {
  assert.deepEqual(
    ["src/app/api/purchase/route.ts", "src/app/(site)/page.tsx", "src/domain/rng.ts", "src/content/site.ts"].map(
      layerOf,
    ),
    ["api", "app", "domain", "content"],
  );
});

test("generated files, type declarations, non-code files and files outside src/ aren't measured", () => {
  const paths = [
    "src/domain/players/poolData.generated.ts",
    "src/types/globals.d.ts",
    "src/content/players.json",
    "scripts/test/run.ts",
    "src/hooks/useCoins.ts",
  ];
  assert.deepEqual(paths.filter(isMeasuredSource), ["src/hooks/useCoins.ts"]);
});

test("a file no test reached counts every line, function and branch, none covered", () => {
  const code = "export function f(a: number) {\n  return a > 1 ? a : 0;\n}\n";
  const { files } = layerCoverage(
    ["src/hooks/useF.ts"],
    () => null,
    () => code,
  );
  assert.deepEqual(files, [
    {
      path: "src/hooks/useF.ts",
      reached: false,
      lines: { hit: 0, total: 1 },
      functions: { hit: 0, total: 1 },
      branches: { hit: 0, total: 2 },
    },
  ]);
});

test("a layer's totals add its reached files' counts to its unreached files' full size, and so does the total", () => {
  const sources: Record<string, string> = {
    "src/hooks/useA.ts": "export function useA() {\n  return 1;\n}\n",
    "src/hooks/useB.ts": "export function useB() {\n  return 1;\n}\nexport const x = 2;\n",
  };
  const reachedA = {
    lines: { hit: 1, total: 1 },
    functions: { hit: 1, total: 1 },
    branches: { hit: 0, total: 0 },
  };
  const { summary } = layerCoverage(
    Object.keys(sources),
    (p) => (p === "src/hooks/useA.ts" ? reachedA : null),
    (p) => sources[p],
  );
  const hooks = summary.find((r) => r.layer === "hooks")!;
  assert.deepEqual(
    [hooks.files, hooks.lines, hooks.functions],
    [
      { hit: 1, total: 2 },
      { hit: 1, total: 3 },
      { hit: 1, total: 2 },
    ],
  );
  assert.deepEqual(summary.find((r) => r.layer === "all")!.lines, { hit: 1, total: 3 });
});

test("a file of types alone isn't counted among the files a test should reach: it has nothing to run", () => {
  const sources: Record<string, string> = {
    "src/domain/a.ts": "export const a = () => 1;\n",
    "src/domain/shapes.ts": "export interface Shape {\n  id: string;\n}\nexport type Id = string;\n",
  };
  const { summary } = layerCoverage(
    Object.keys(sources),
    (p) =>
      p === "src/domain/a.ts"
        ? { lines: { hit: 1, total: 1 }, functions: { hit: 1, total: 1 }, branches: { hit: 0, total: 0 } }
        : null,
    (p) => sources[p],
  );
  const domain = summary.find((r) => r.layer === "domain")!;
  assert.deepEqual(domain.files, { hit: 1, total: 1 });
});
