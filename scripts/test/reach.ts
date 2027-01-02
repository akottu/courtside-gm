// Which files a test reaches through its imports (@/, relative paths, dynamic import()/require(), and the golden
// scripts it plays by path). Used by `npm run test:changed` (run the tests that reach what changed) and
// `npm run mutation` (find the tests worth running for a file).
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";

const EXTENSIONS = ["", ".ts", ".tsx", ".mjs", ".js", ".json", "/index.ts", "/index.tsx"];
const IMPORT = /(?:from\s+|import\s*\(\s*|require\s*\(\s*|import\s+)["']([^"']+)["']|["'](tests\/[^"']+\.ts)["']/g;

/** The import graph of the repo at `root`, read lazily and remembered. */
export function importGraph(root: string) {
  function resolve(spec: string, from: string): string | null {
    let base: string;
    if (spec.startsWith("@/")) base = join("src", spec.slice(2));
    else if (spec.startsWith(".")) base = join(dirname(from), spec);
    else if (/^tests\/.+\.ts$/.test(spec)) base = spec;
    else return null; // a package
    for (const ext of EXTENSIONS) {
      const p = base + ext;
      if (existsSync(join(root, p)) && statSync(join(root, p)).isFile()) return p;
    }
    return null;
  }
  const direct = new Map<string, string[]>();
  function importsOf(file: string): string[] {
    let found = direct.get(file);
    if (!found) {
      found = /\.(ts|tsx|mjs|js)$/.test(file)
        ? Array.from(readFileSync(join(root, file), "utf8").matchAll(IMPORT))
            .map((m) => resolve(m[1] ?? m[2], file))
            .filter((p): p is string => p !== null)
        : [];
      direct.set(file, found);
    }
    return found;
  }
  /** Every file a test reaches through its imports, itself included. */
  function closure(test: string): Set<string> {
    const seen = new Set<string>([test]);
    const todo = [test];
    for (let f = todo.pop(); f !== undefined; f = todo.pop()) {
      for (const d of importsOf(f)) {
        if (seen.has(d)) continue;
        seen.add(d);
        todo.push(d);
      }
    }
    return seen;
  }
  return { importsOf, closure };
}
