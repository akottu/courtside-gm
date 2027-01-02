/**
 * Tooling: what coverage counts in a file (scripts/measures/codePoints.ts): functions with a body, each arm of a
 * branch, and each line a statement starts on. Not behavior tests of the game.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { codePoints } from "../../../scripts/measures/codePoints";

const lines = (code: string) => codePoints("src/x.ts", code).lines.map((p) => p.line);
const branchCount = (code: string) => codePoints("src/x.tsx", code).branches.length;

test("each function with a body counts once, at its body; overloads and interface methods don't", () => {
  const code = [
    "export function f(a: string): string;",
    "export function f(a: unknown) { return a; }",
    "interface I { m(): void }",
    "const g = (n: number) => n + 1;",
    "class C { m() { return 1; } }",
  ].join("\n");
  assert.deepEqual(
    codePoints("src/x.ts", code).functions.map((p) => [p.line, p.column]),
    [
      [2, 30],
      [4, 25],
      [5, 14],
    ],
  );
});

test("each arm of a branch counts: both sides of ?:, then and else, the right side of && || ??", () => {
  assert.equal(branchCount("const a = x ? 1 : 2;"), 2);
  assert.equal(branchCount("if (x) { f(); } else { g(); }"), 2);
  assert.equal(branchCount("if (x) f();"), 1);
  assert.equal(branchCount("const a = x && y; const b = x || y; const c = x ?? y;"), 3);
  assert.equal(branchCount("const el = <div>{open && <p>hi</p>}</div>;"), 1);
});

test("a case with statements, a catch and a loop body count; an empty case that falls through doesn't", () => {
  assert.equal(branchCount('switch (k) { case "a": case "b": f(); break; default: g(); }'), 2);
  assert.equal(branchCount("try { f(); } catch { g(); }"), 1);
  assert.equal(branchCount("for (const x of xs) { f(x); } while (y) { g(); }"), 2);
});

test("lines are those a statement starts on: imports, types, declare and function headers aren't statements", () => {
  const code = [
    'import { a } from "./a";',
    "type T = number;",
    "declare const d: T;",
    "export function f() {",
    "  const x = 1; const y = 2;",
    "  return x + y;",
    "}",
    "export const g = () =>",
    "  1;",
  ].join("\n");
  assert.deepEqual(lines(code), [5, 6, 8, 9]);
});
