// Configuration: the recap template banks only use placeholders the recap writer fills, never repeat a
// template, and never say "you" (the same recap is shown to both GMs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as T from "@/domain/recap/recapTemplates";

const TEMPLATES = Object.values(T)
  .filter((v): v is string[] => Array.isArray(v))
  .flat();

/**
 * The placeholder keys the recap writer actually sets, read from seriesBody in
 * src/domain/recap/narrative.ts (no export holds them): every key of its `vars` object,
 * `Object.assign(vars, {...})` and `say(bank, {...})` extras. Renaming a key there makes templates that still use the old name fail this check.
 */
function filledKeys(): Set<string> {
  const file = readFileSync(join(process.cwd(), "src/domain/recap/narrative.ts"), "utf8");
  // Only seriesBody fills these banks (the headline and the one-game recap have their own).
  const start = file.indexOf("function seriesBody(");
  const src = file.slice(start, file.indexOf("\nfunction ", start + 1));
  assert.ok(start >= 0 && src.includes("T.OPEN_DUO"), "seriesBody not found in narrative.ts");
  const keys = new Set<string>();
  const openers = /const vars: Record<string, string> = \{|Object\.assign\(vars, \{|say\(\s*[\w.]+,\s*\{/g;
  for (const m of Array.from(src.matchAll(openers))) {
    // Read the object literal up to its matching brace.
    let depth = 1;
    let end = m.index! + m[0].length;
    while (depth > 0 && end < src.length) {
      if (src[end] === "{") depth++;
      else if (src[end] === "}") depth--;
      end++;
    }
    const literal = src.slice(m.index! + m[0].length, end - 1);
    for (const k of Array.from(literal.matchAll(/(?:^|[,{\n])\s*(\w+):/g))) keys.add(k[1]);
  }
  return keys;
}
const FILLED = filledKeys();

test("every template uses only placeholders the recap writer fills", () => {
  assert.ok(FILLED.size >= 10, `read only: ${Array.from(FILLED).join(" ")}`);
  for (const t of TEMPLATES) {
    for (const k of (t.match(/\{\w+\}/g) ?? []).map((x) => x.slice(1, -1))) {
      assert.ok(FILLED.has(k), `unknown {${k}} in: ${t}`);
    }
  }
});

test("no template appears twice", () => {
  assert.deepEqual(
    TEMPLATES.filter((t, i) => TEMPLATES.indexOf(t) !== i),
    [],
  );
});

test("no template says 'you'", () => {
  assert.deepEqual(
    TEMPLATES.filter((t) => /\byou\b/i.test(t)),
    [],
  );
});
