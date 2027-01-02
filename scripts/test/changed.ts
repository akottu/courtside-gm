// Runs only the tests affected by what changed: `npm run test:changed`.
//
// "Changed" = files that differ from main (committed on this branch, staged,
// unstaged or new). A test runs when it, or anything it imports (followed
// through @/ and relative imports, and the golden scripts it plays by path),
// changed. A schema change (db/schema/, supabase/) runs every database test.
// Run `npm test` before a commit; this is the quick loop while working.
//
//   npm run test:changed              # against main
//   npm run test:changed -- origin/main
//   npm run test:changed -- --api     # include tests/api (needs `supabase start`)
//   npm run test:changed -- --list    # print the files, don't run them
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { importGraph } from "./reach";

const ROOT = join(__dirname, "../..");
const args = process.argv.slice(2);
const withApi = args.includes("--api");
const listOnly = args.includes("--list");
const base = args.find((a) => !a.startsWith("--")) ?? "main";

const git = (...a: string[]) =>
  execFileSync("git", a, { cwd: ROOT, encoding: "utf8" })
    .split("\n")
    .filter((l) => l.length > 0);

const changed = new Set([
  ...git("diff", "--name-only", `${base}...HEAD`),
  ...git("diff", "--name-only", "HEAD"),
  ...git("ls-files", "--others", "--exclude-standard"),
]);

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [relative(ROOT, p)];
  });
}

const isTest = (f: string) => /\.test\.tsx?$/.test(f);
const kinds = ["unit", "config", "db", "ui", ...(withApi ? ["api"] : [])];
const testFiles = kinds.flatMap((k) => walk(join(ROOT, "tests", k)).filter(isTest));

const { closure } = importGraph(ROOT);

const schemaChanged = Array.from(changed).some((f) => f.startsWith("db/schema/") || f.startsWith("supabase/"));
const selected = testFiles.filter((t) => {
  if (schemaChanged && (t.startsWith("tests/db/") || t.startsWith("tests/api/"))) return true;
  return Array.from(closure(t)).some((d) => changed.has(d));
});

if (selected.length === 0) {
  console.log(`No tests touch what changed since ${base}.`);
  process.exit(0);
}
console.log(`${selected.length} of ${testFiles.length} test files touch what changed since ${base}:`);
for (const f of selected) console.log(`  ${f}`);
if (listOnly) process.exit(0);

// Unit, config and database tests through the fast runner; API tests one process per file
// (they replace the global fetch and share the stack's settings).
const api = selected.filter((f) => f.startsWith("tests/api/"));
const rest = selected.filter((f) => !f.startsWith("tests/api/"));
const tsx = join(ROOT, "node_modules/.bin/tsx");
let status = 0;
if (rest.length > 0)
  status ||= spawnSync(tsx, ["scripts/test/run.ts", ...rest], { cwd: ROOT, stdio: "inherit" }).status ?? 1;
if (api.length > 0)
  status ||=
    spawnSync(tsx, ["--conditions=react-server", "--test", ...api], { cwd: ROOT, stdio: "inherit" }).status ?? 1;
process.exit(status);
