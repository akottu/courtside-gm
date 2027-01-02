// Runs test files fast: splits them into one group per core and runs each group
// in a single process (`--experimental-test-isolation=none`), so the ~1 s it
// takes to start TypeScript is paid once per group, not once per file.
// Files are balanced by how long they took last time.
//
//   tsx scripts/test/run.ts                 # tests/unit, tests/config, tests/db, tests/ui
//   tsx scripts/test/run.ts --timing        # also list the slowest files and tests
//   tsx scripts/test/run.ts --coverage      # also leave V8's raw coverage in coverage/v8 (read by scripts/measures)
//   tsx scripts/test/run.ts --isolated      # one process per file instead (slower; as `npm run test:isolated`)
//   tsx scripts/test/run.ts tests/unit/draft/resolveRound.test.ts …
//
// Two kinds of test run in different processes (PROCESSES below): the game rules, server and database tests with
// the `react-server` condition (so `import "server-only"` loads), and the component and hook tests in tests/ui on
// a browser page (happy-dom) with React's browser build.
//
// Files in one group share a process, so a test that only passes because of
// what another file left behind could hide here: `npm run test:isolated` (one
// process per file) catches that.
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

/** How each kind of test file is run: which folders it's in, and the flags and settings its processes need. */
const PROCESSES = {
  server: { dirs: ["unit", "config", "db"], args: ["--conditions=react-server"], env: {} },
  ui: {
    dirs: ["ui"],
    args: ["--import", join(ROOT, "tests/helpers/domGlobals.ts")],
    // React's automatic JSX runtime for tsx; the root tsconfig keeps Next's "preserve".
    env: { TSX_TSCONFIG_PATH: join(ROOT, "tests/ui/tsconfig.json") },
  },
} as const;
type Kind = keyof typeof PROCESSES;
const kindOf = (file: string): Kind => (file.startsWith("tests/ui/") ? "ui" : "server");

const args = process.argv.slice(2);
const timing = args.includes("--timing");
const isolated = args.includes("--isolated");
// V8's own coverage, raw: one file per process, merged by scripts/measures/v8Coverage.ts. (Node's built-in
// --experimental-test-coverage numbers depend on which files share a process, so they can't hold a floor.)
const coverage = args.includes("--coverage");
const COVERAGE_DIR = join(ROOT, "coverage/v8");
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
    : Object.values(PROCESSES).flatMap((p) => p.dirs.flatMap((k) => walk(`tests/${k}`)))
)
  .filter((f) => /\.test\.tsx?$/.test(f))
  .sort();
if (files.length === 0) {
  console.log("No test files.");
  process.exit(0);
}

// ── Split into groups, longest first, each to the least-loaded group of its kind ──
const last: Record<string, number> = existsSync(TIMES) ? JSON.parse(readFileSync(TIMES, "utf8")) : {};
const weight = (f: string) => last[f] ?? 50 + statSync(join(ROOT, f)).size / 20;
// One group per physical core (logical cores / 2): more groups only fight over the same cores.
// TEST_GROUPS=n overrides it. The UI tests are few so far: one group of their own, beside the others.
const defaultGroups = Math.min(10, Math.max(2, Math.ceil(availableParallelism() / 2)));
const serverFiles = files.filter((f) => kindOf(f) === "server");
const uiFiles = files.filter((f) => kindOf(f) === "ui");
const serverGroups = Math.max(1, Math.min(serverFiles.length, Number(process.env.TEST_GROUPS) || defaultGroups));

interface Group {
  kind: Kind;
  files: string[];
  load: number;
}
function split(kind: Kind, kindFiles: string[], count: number): Group[] {
  if (kindFiles.length === 0) return [];
  const groups: Group[] = Array.from({ length: count }, () => ({ kind, files: [], load: 0 }));
  for (const f of [...kindFiles].sort((a, b) => weight(b) - weight(a))) {
    const g = groups.reduce((min, x) => (x.load < min.load ? x : min));
    g.files.push(f);
    g.load += weight(f);
  }
  return groups;
}
const groups = [...split("server", serverFiles, serverGroups), ...split("ui", uiFiles, 1)];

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

function runGroup(group: Group, i: number): Promise<{ results: Result[]; code: number; output: string }> {
  const dest = join(out, `group-${i}.jsonl`);
  const kind = PROCESSES[group.kind];
  return new Promise((resolve) => {
    const child = spawn(
      TSX,
      [
        ...kind.args,
        "--test",
        // Isolated: Node's own runner, one process per file. Otherwise the whole group in this one process.
        ...(isolated ? [] : ["--experimental-test-isolation=none"]),
        `--test-reporter=${REPORTER}`,
        `--test-reporter-destination=${dest}`,
        ...group.files,
      ],
      {
        cwd: ROOT,
        env: {
          ...process.env,
          ...kind.env,
          NODE_NO_WARNINGS: "1",
          ...(coverage ? { NODE_V8_COVERAGE: COVERAGE_DIR } : {}),
        },
      },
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
  if (coverage) {
    rmSync(COVERAGE_DIR, { recursive: true, force: true });
    mkdirSync(COVERAGE_DIR, { recursive: true });
  }
  // Isolated runs go one kind at a time: Node already runs a process per file on every core.
  const runs = isolated
    ? await groups.reduce<Promise<Awaited<ReturnType<typeof runGroup>>[]>>(
        async (done, g, i) => [...(await done), await runGroup(g, i)],
        Promise.resolve([]),
      )
    : await Promise.all(groups.map((g, i) => runGroup(g, i)));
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
  const how = isolated ? "one process per file" : `${groups.length} groups`;
  console.log(
    `\n${tests.length} tests in ${files.length} files (${how}, ${((Date.now() - started) / 1000).toFixed(1)}s): ` +
      `${count("pass")} pass, ${failed} fail, ${count("todo")} todo${count("skip") ? `, ${count("skip")} skipped` : ""}`,
  );
  process.exit(failed > 0 || crashed.length > 0 ? 1 : 0);
})();
