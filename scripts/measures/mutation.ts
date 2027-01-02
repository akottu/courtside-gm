// Mutation testing for src/domain (architecture-standards §10): make a small change to the code on purpose (a
// mutant), run the tests that execute that spot, and see whether any fails. A mutant no test notices is a missing
// test or dead code. Run by hand (it takes a while); never in CI.
//
//   npm run mutation                       # the domain sample (1 in 8 mutants, about an hour on 2 cores)
//   npm run mutation -- src/domain/draft   # only files under a path (prints results; doesn't write the report)
//   npm run mutation -- --all              # every mutant (hours)
//   npm run mutation -- --write            # after a full-domain run: write tests/MUTATION.md and move the floor
//   npm run mutation -- --workers 4 --fresh
//
// How: (1) every unit and config test file runs once on its own with V8's coverage, which says which mutants each
// one executes; (2) each mutant is applied in a worker's own copy of the repo and its covering tests run there, in
// one process per chunk, the tests that import the file first; a failing chunk or a timeout means detected.
// Results are cached by the file's and the covering tests' contents, so a rerun only tries what changed.
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { execFileSync } from "node:child_process";
import { isMeasuredSource } from "./coverage";
import { applyMutant, mutantsOf, type Mutant } from "./mutants";
import { countAt, readRuns } from "./v8Coverage";
import {
  MUTATION_REPORT,
  mutationSummary,
  renderMutationReport,
  sampled,
  type MutantResult,
  type Status,
} from "./mutationReport";
import { judge, describe } from "./ratchet";
import { importGraph } from "../test/reach";

const ROOT = join(__dirname, "../..");
const TSX = "node_modules/.bin/tsx";
const CACHE = join(ROOT, "node_modules/.cache/courtside-gm/mutation-results.json");
const MEASURES = join(ROOT, "measures.json");

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(name);
const option = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const all = flag("--all");
const SAMPLE = all ? 1 : Number(option("--sample") ?? 8);
const WORKERS = Number(option("--workers") ?? availableParallelism());
const fresh = flag("--fresh");
const write = flag("--write");
const paths = args.filter((a, i) => !a.startsWith("--") && !["--sample", "--workers"].includes(args[i - 1]));

function walk(dir: string): string[] {
  if (!existsSync(join(ROOT, dir))) return [];
  return readdirSync(join(ROOT, dir)).flatMap((name) => {
    const p = join(dir, name);
    return statSync(join(ROOT, p)).isDirectory() ? walk(p) : [p];
  });
}
const hash = (s: string) => createHash("sha1").update(s).digest("hex").slice(0, 16);
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");

// ── What to mutate ──────────────────────────────────────────────────────────
const targets = walk("src/domain")
  .filter(isMeasuredSource)
  .filter((f) => paths.length === 0 || paths.some((p) => f.startsWith(p)))
  .sort();
const fullRun = paths.length === 0;
const mutants = targets.flatMap((f) => mutantsOf(f, read(f))).filter((m) => sampled(m, read(m.file), SAMPLE));
console.log(`${mutants.length} mutants in ${targets.length} files (1 in ${SAMPLE}).`);

// ── A process with a time limit ──────────────────────────────────────────────
function runTests(cwd: string, files: string[], env: Record<string, string>, limitMs: number) {
  return new Promise<{ code: number | null; timedOut: boolean; ms: number }>((resolve) => {
    const started = Date.now();
    const child = spawn(
      join(cwd, TSX),
      ["--conditions=react-server", "--test", "--experimental-test-isolation=none", "--test-reporter=dot", ...files],
      // Its own process group, so a timeout kills tsx's test process too (killing tsx alone left it running).
      { cwd, env: { ...process.env, NODE_NO_WARNINGS: "1", ...env }, stdio: "ignore", detached: true },
    );
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      try {
        process.kill(-child.pid!, "SIGKILL");
      } catch {
        // Already gone: the group ended between the timer and the kill.
      }
    }, limitMs);
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ code, timedOut, ms: Date.now() - started });
    });
  });
}

/** Runs `jobs` with at most `n` at once. */
async function pool<T>(items: T[], n: number, job: (item: T, worker: number) => Promise<void>) {
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async (_, worker) => {
      while (next < items.length) await job(items[next++], worker);
    }),
  );
}

// ── Which tests execute each mutant ──────────────────────────────────────────
async function coverageMap(testFiles: string[]) {
  const covering = new Map<string, string[]>(mutants.map((m) => [`${m.file}#${m.id}`, []]));
  const duration = new Map<string, number>();
  const byFile = new Map<string, Mutant[]>();
  for (const m of mutants) byFile.set(m.file, [...(byFile.get(m.file) ?? []), m]);
  const base = mkdtempSync(join(tmpdir(), "cgm-mutation-cov-"));
  let done = 0;
  await pool(testFiles, WORKERS, async (test, worker) => {
    const dir = join(base, `t${worker}-${done}`);
    const r = await runTests(ROOT, [test], { NODE_V8_COVERAGE: dir }, 10 * 60_000);
    duration.set(test, r.ms);
    if (existsSync(dir)) {
      for (const [file, runs] of Array.from(readRuns(ROOT, dir))) {
        for (const m of byFile.get(file) ?? [])
          if (runs.some((run) => countAt(run, m.at) > 0)) covering.get(`${m.file}#${m.id}`)!.push(test);
      }
      rmSync(dir, { recursive: true, force: true });
    }
    if (++done % 50 === 0) console.log(`  coverage: ${done} of ${testFiles.length} test files`);
  });
  rmSync(base, { recursive: true, force: true });
  return { covering, duration };
}

// ── Each worker's own copy of the repo ──────────────────────────────────────
function sandbox(worker: number): string {
  const dir = join(tmpdir(), `cgm-mutation-w${worker}`);
  rmSync(dir, { recursive: true, force: true });
  const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], {
    cwd: ROOT,
    encoding: "utf8",
  })
    .split("\n")
    .filter((f) => f && existsSync(join(ROOT, f)));
  for (const f of files) {
    mkdirSync(dirname(join(dir, f)), { recursive: true });
    cpSync(join(ROOT, f), join(dir, f));
  }
  symlinkSync(join(ROOT, "node_modules"), join(dir, "node_modules"));
  return dir;
}

/** The tests that import the mutated file itself come first: they're the likeliest to notice, and quick. */
function order(file: string, tests: string[], duration: Map<string, number>): string[][] {
  const spec = `@/${relative("src", file).replace(/\.tsx?$/, "")}`;
  const direct = tests.filter((t) => read(t).includes(`"${spec}"`));
  const rest = tests.filter((t) => !direct.includes(t)).sort((a, b) => (duration.get(a) ?? 0) - (duration.get(b) ?? 0));
  const chunks: string[][] = [];
  const first = [...direct, ...rest.splice(0, Math.max(0, 8 - direct.length))];
  if (first.length) chunks.push(first);
  while (rest.length) chunks.push(rest.splice(0, 25));
  return chunks;
}

void (async () => {
  // Only tests whose imports reach a file being mutated can execute its mutants.
  const { closure } = importGraph(ROOT);
  const wanted = new Set(targets);
  const testFiles = ["unit", "config"]
    .flatMap((k) => walk(`tests/${k}`))
    .filter((f) => f.endsWith(".test.ts"))
    .filter((t) => Array.from(closure(t)).some((f) => wanted.has(f)))
    .sort();
  console.log(`Finding which of ${testFiles.length} test files execute each mutant…`);
  const { covering, duration } = await coverageMap(testFiles);

  const cache: Record<string, Status> = !fresh && existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, "utf8")) : {};
  const keyOf = (m: Mutant, tests: string[]) =>
    hash([read(m.file), m.id, ...tests.map((t) => `${t}:${hash(read(t))}`)].join("\n"));

  const results: MutantResult[] = [];
  const todo: { m: Mutant; tests: string[]; key: string }[] = [];
  for (const m of mutants) {
    const tests = covering.get(`${m.file}#${m.id}`)!;
    const key = keyOf(m, tests);
    if (tests.length === 0) results.push({ mutant: m, status: "no coverage", tests: 0 });
    else if (cache[key]) results.push({ mutant: m, status: cache[key], tests: tests.length });
    else todo.push({ m, tests, key });
  }
  console.log(`${results.length} known (cached or not covered); running ${todo.length}.`);

  const boxes = Array.from({ length: Math.min(WORKERS, todo.length) }, (_, w) => sandbox(w));
  let done = 0;
  const started = Date.now();
  await pool(todo, boxes.length, async ({ m, tests, key }, worker) => {
    const box = boxes[worker];
    const original = read(m.file);
    writeFileSync(join(box, m.file), applyMutant(original, m));
    let status: Status = "survived";
    try {
      for (const chunk of order(m.file, tests, duration)) {
        const expected = chunk.reduce((t, f) => t + (duration.get(f) ?? 2000), 0);
        const r = await runTests(box, chunk, {}, 3 * expected + 15_000);
        if (r.timedOut) status = "timeout";
        else if (r.code !== 0) status = "killed";
        if (status !== "survived") break;
      }
    } finally {
      writeFileSync(join(box, m.file), original);
    }
    cache[key] = status;
    results.push({ mutant: m, status, tests: tests.length });
    if (++done % 25 === 0 || done === todo.length) {
      const mins = (Date.now() - started) / 60_000;
      console.log(`  ${done} of ${todo.length} (${mins.toFixed(1)} min)`);
      mkdirSync(dirname(CACHE), { recursive: true });
      writeFileSync(CACHE, JSON.stringify(cache));
    }
  });
  for (const b of boxes) rmSync(b, { recursive: true, force: true });
  mkdirSync(dirname(CACHE), { recursive: true });
  writeFileSync(CACHE, JSON.stringify(cache));

  const report = renderMutationReport(results, {
    sample: SAMPLE,
    totalMutants: targets.reduce((n, f) => n + mutantsOf(f, read(f)).length, 0),
    commit: execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: ROOT, encoding: "utf8" }).trim(),
    date: new Date().toISOString().slice(0, 10),
  });
  const summary = mutationSummary(report)!;
  console.log(`\n${report.split("\n").find((l) => l.startsWith("**"))}`);
  for (const r of results.filter((r) => r.status === "survived").slice(0, 30))
    console.log(
      `  survived  ${r.mutant.file}:${r.mutant.at.line}  ${r.mutant.operator}  ${r.mutant.original} → ${r.mutant.replacement}`,
    );

  if (write) {
    if (!fullRun || SAMPLE !== 8) {
      console.error("--write records only the standard run (all of src/domain, 1 in 8). Nothing written.");
      process.exit(1);
    }
    writeFileSync(join(ROOT, MUTATION_REPORT), report);
    const stored = JSON.parse(readFileSync(MEASURES, "utf8"));
    const name = "mutation.domain.score";
    const v = judge(
      { name, current: summary.score, direction: "floor", unit: "percent", noise: 0.5 },
      stored.measures[name]?.floor,
    );
    console.log(describe(v));
    // Only an improvement moves the floor (as ratchet.ts's ratchetLimits).
    const next = v.status === "better" ? v.next : v.limit;
    stored.measures[name] = {
      floor: next,
      baseline: stored.measures[name]?.baseline ?? next,
      since: stored.measures[name]?.since ?? new Date().toISOString().slice(0, 10),
    };
    stored.measures = Object.fromEntries(Object.entries(stored.measures).sort(([a], [b]) => a.localeCompare(b)));
    writeFileSync(MEASURES, `${JSON.stringify(stored, null, 2)}\n`);
    console.log(`Wrote ${MUTATION_REPORT} and the floor in measures.json.`);
  }
})();
