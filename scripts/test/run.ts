// Runs test files fast: splits them into one group per core and runs each group
// in a single process (`--experimental-test-isolation=none`), so the ~1 s it
// takes to start TypeScript is paid once per group, not once per file.
// Files are balanced by how long they took last time.
//
//   tsx scripts/test/run.ts                 # tests/unit, tests/config, tests/db
//   tsx scripts/test/run.ts --timing        # also list the slowest files and tests
//   tsx scripts/test/run.ts tests/unit/draft/resolveRound.test.ts …
//
// Files in one group share a process, so a test that only passes because of
// what another file left behind could hide here: `npm run test:isolated` (one
// process per file, as CI runs) catches that.
import { spawn } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { join, relative } from "node:path";

const ROOT = join(__dirname, "../..");
const TSX = join(ROOT, "node_modules/.bin/tsx");
const REPORTER = join(ROOT, "scripts/test/collect-reporter.mjs");
const TIMES = join(ROOT, "node_modules/.cache/courtside-gm/test-times.json");
const SLOW_TEST_MS = 1000;
const SLOW_FILE_MS = 2000;

const args = process.argv.slice(2);
const timing = args.includes("--timing");
const named = args.filter((a) => !a.startsWith("--"));

function walk(dir: string): string[] {
  if (!existsSync(join(ROOT, dir))) return [];
  return readdirSync(join(ROOT, dir)).flatMap((name) => {
    const p = join(dir, name);
    return statSync(join(ROOT, p)).isDirectory() ? walk(p) : [p];
  });
}
const files = (
  named.length > 0
    ? named.map((f) => relative(ROOT, join(ROOT, f)))
    : ["unit", "config", "db"].flatMap((k) => walk(`tests/${k}`))
)
  .filter((f) => f.endsWith(".test.ts"))
  .sort();
if (files.length === 0) {
  console.log("No test files.");
  process.exit(0);
}

// ── Split into groups, longest first, each to the least-loaded group ──────────
const last: Record<string, number> = existsSync(TIMES) ? JSON.parse(readFileSync(TIMES, "utf8")) : {};
const weight = (f: string) => last[f] ?? 50 + statSync(join(ROOT, f)).size / 20;
// One group per physical core (logical cores / 2): more groups only fight over the same cores.
// TEST_GROUPS=n overrides it.
const defaultGroups = Math.min(10, Math.max(2, Math.ceil(availableParallelism() / 2)));
const groupCount = Math.max(1, Math.min(files.length, Number(process.env.TEST_GROUPS) || defaultGroups));
const groups = Array.from({ length: groupCount }, () => ({ files: [] as string[], load: 0 }));
for (const f of [...files].sort((a, b) => weight(b) - weight(a))) {
  const g = groups.reduce((min, x) => (x.load < min.load ? x : min));
  g.files.push(f);
  g.load += weight(f);
}

// ── Run every group at once ──────────────────────────────────────────────────
interface Result {
  file: string;
  name: string;
  nesting: number;
  suite: boolean;
  ms: number;
  result: "pass" | "fail" | "todo" | "skip";
  error?: string;
}
const out = mkdtempSync(join(tmpdir(), "courtside-gm-tests-"));
const started = Date.now();

function runGroup(groupFiles: string[], i: number): Promise<{ results: Result[]; code: number; output: string }> {
  const dest = join(out, `group-${i}.jsonl`);
  return new Promise((resolve) => {
    const child = spawn(
      TSX,
      [
        "--conditions=react-server",
        "--test",
        "--experimental-test-isolation=none",
        `--test-reporter=${REPORTER}`,
        `--test-reporter-destination=${dest}`,
        ...groupFiles,
      ],
      { cwd: ROOT, env: { ...process.env, NODE_NO_WARNINGS: "1" } },
    );
    let output = "";
    child.stdout.on("data", (d) => (output += d));
    child.stderr.on("data", (d) => (output += d));
    child.on("close", (code) => {
      const results = existsSync(dest)
        ? readFileSync(dest, "utf8")
            .split("\n")
            .filter(Boolean)
            .map((l) => JSON.parse(l) as Result)
        : [];
      resolve({ results, code: code ?? 1, output });
    });
  });
}

void (async () => {
  const runs = await Promise.all(groups.map((g, i) => runGroup(g.files, i)));
  rmSync(out, { recursive: true, force: true });
  const results = runs.flatMap((r) => r.results);
  const tests = results.filter((r) => !r.suite);
  const count = (k: Result["result"]) => tests.filter((t) => t.result === k).length;
  const failures = results.filter((r) => r.result === "fail" && r.error);

  // A group that crashed before reporting (a syntax error, a throw at load) shows its own output.
  const crashed = runs.filter((r) => r.code !== 0 && !r.results.some((t) => t.result === "fail"));

  // Per-file time: its top-level tests and suites.
  const perFile = new Map<string, number>();
  for (const r of results.filter((r) => r.nesting === 0)) perFile.set(r.file, (perFile.get(r.file) ?? 0) + r.ms);
  mkdirSync(join(TIMES, ".."), { recursive: true });
  writeFileSync(TIMES, JSON.stringify({ ...last, ...Object.fromEntries(perFile) }));

  for (const f of failures) console.log(`\nFAIL ${f.file}\n  ${f.name}\n    ${f.error!.split("\n").join("\n    ")}`);
  for (const r of crashed)
    console.log(`\nA test group stopped before reporting (exit ${r.code}):\n${r.output.slice(-4000)}`);

  if (timing) {
    const secs = (ms: number) => `${(ms / 1000).toFixed(2)}s`.padStart(7);
    const flag = (ms: number, limit: number) => (ms > limit ? "SLOW " : "     ");
    console.log(`\nSlowest files (over ${SLOW_FILE_MS / 1000}s is flagged)`);
    for (const [f, ms] of Array.from(perFile)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 15))
      console.log(`${secs(ms)}  ${flag(ms, SLOW_FILE_MS)}${f}`);
    console.log(`\nSlowest tests (over ${SLOW_TEST_MS / 1000}s is flagged)`);
    for (const t of results
      .filter((r) => r.nesting === 0 && !r.suite)
      .sort((a, b) => b.ms - a.ms)
      .slice(0, 15))
      console.log(`${secs(t.ms)}  ${flag(t.ms, SLOW_TEST_MS)}${t.file}: ${t.name}`);
  }

  const failed = count("fail");
  console.log(
    `\n${tests.length} tests in ${files.length} files (${groupCount} groups, ${((Date.now() - started) / 1000).toFixed(1)}s): ` +
      `${count("pass")} pass, ${failed} fail, ${count("todo")} todo${count("skip") ? `, ${count("skip")} skipped` : ""}`,
  );
  process.exit(failed > 0 || crashed.length > 0 ? 1 : 0);
})();
