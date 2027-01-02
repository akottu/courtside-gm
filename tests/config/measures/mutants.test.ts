/**
 * Tooling: the mutants mutation testing makes (scripts/measures/mutants.ts) and its report and sample
 * (mutationReport.ts). Not behavior tests of the game.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { applyMutant, mutantsOf } from "../../../scripts/measures/mutants";
import {
  mutationSummary,
  renderMutationReport,
  sampled,
  type MutantResult,
} from "../../../scripts/measures/mutationReport";

const changes = (code: string) =>
  mutantsOf("src/domain/x.ts", code).map((m) => `${m.operator}: ${applyMutant(code, m)}`);

test("a comparison is flipped and pushed past its boundary; a condition is forced both ways", () => {
  assert.deepEqual(changes("if (a < b) f();").sort(), [
    "ConditionalExpression: if (false) f();",
    "ConditionalExpression: if (true) f();",
    "EqualityOperator: if (a <= b) f();",
    "EqualityOperator: if (a >= b) f();",
  ]);
});

test("&& and || swap, arithmetic swaps, ! is dropped, a literal true becomes false, ++ becomes --", () => {
  const all = changes("const v = !a && b + c; let t = true; i++;");
  for (const want of [
    "LogicalOperator: const v = !a || b + c; let t = true; i++;",
    "ArithmeticOperator: const v = !a && b - c; let t = true; i++;",
    "BooleanLiteral: const v = a && b + c; let t = true; i++;",
    "BooleanLiteral: const v = !a && b + c; let t = false; i++;",
    "UpdateOperator: const v = !a && b + c; let t = true; i--;",
  ])
    assert.ok(all.includes(want), want);
});

test("a function's body is emptied and Math.min becomes Math.max; an empty body and a string are left alone", () => {
  const all = changes('function f() { return Math.min(a, b); } function g() {} const s = "x";');
  assert.ok(all.includes('BlockStatement: function f() {} function g() {} const s = "x";'));
  assert.ok(all.includes('MethodExpression: function f() { return Math.max(a, b); } function g() {} const s = "x";'));
  assert.equal(
    all.filter((c) => c.includes("function g() {}") && c.startsWith("BlockStatement: function f() { return")).length,
    0,
  );
  assert.equal(all.filter((c) => c.includes('""')).length, 0);
});

test("the sample keeps a mutant whatever else changes in the file, and 1 in 1 keeps them all", () => {
  const before = "const a = 1;\nif (x < y) f();\n";
  const after = "// a new first line\nconst a = 1;\nconst b = 2;\nif (x < y) f();\n";
  const pick = (code: string) =>
    mutantsOf("src/domain/x.ts", code)
      .filter((m) => sampled(m, code, 3))
      .map((m) => `${m.operator}:${m.replacement}`);
  assert.deepEqual(pick(after), pick(before));
  assert.equal(
    mutantsOf("src/domain/x.ts", before).filter((m) => sampled(m, before, 1)).length,
    mutantsOf("src/domain/x.ts", before).length,
  );
});

test("the report states the score over every mutant (uncovered ones count as not detected), and the score reads back", () => {
  const [m1, m2, m3, m4] = mutantsOf("src/domain/x.ts", "if (a < b) f();");
  const results: MutantResult[] = [
    { mutant: m1, status: "killed", tests: 2 },
    { mutant: m2, status: "timeout", tests: 1 },
    { mutant: m3, status: "survived", tests: 3 },
    { mutant: m4, status: "no coverage", tests: 0 },
  ];
  const report = renderMutationReport(results, { sample: 8, totalMutants: 32, commit: "abc1234", date: "2027-01-02" });
  assert.deepEqual(mutationSummary(report), { score: 50, detected: 2, total: 4 });
  assert.ok(report.includes("66.7% of the 3 that a test runs"));
  // The survivor and the uncovered one are listed under their file with the tests that run them; the detected aren't.
  const listed = report.split("\n").filter((l) => l.startsWith("- 1: "));
  assert.deepEqual(listed, [
    `- 1: ${m3.operator} \`${m3.original}\` → \`${m3.replacement}\` (3)`,
    `- 1: ${m4.operator} \`${m4.original}\` → \`${m4.replacement}\` (0)`,
  ]);
  assert.equal(mutationSummary("# no summary here"), null);
});
