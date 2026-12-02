// A node:test reporter that prints how long each test file and test took and
// flags the slow ones. Used by `npm run test:timing`; see
// docs/standards/testing-standards.md ("Speed").
//
// A file's time is the sum of its top-level tests (setup in before() hooks is
// not included); a test's time includes its subtests.

const SLOW_TEST_MS = 1000;
const SLOW_FILE_MS = 2000;
const SHOW = 15;

const rel = (file) => (file ? file.replace(`${process.cwd()}/`, "") : "(unknown file)");
const secs = (ms) => `${(ms / 1000).toFixed(2)}s`.padStart(7);

export default async function* timingReporter(source) {
  const files = new Map();
  const tests = [];
  let passed = 0;
  let failed = 0;
  let todo = 0;
  const failures = [];

  for await (const event of source) {
    if (event.type !== "test:pass" && event.type !== "test:fail") continue;
    const { data } = event;
    if (data.details?.type === "suite") continue;
    if (data.nesting !== 0) continue;
    const ms = data.details?.duration_ms ?? 0;
    const file = rel(data.file);
    files.set(file, (files.get(file) ?? 0) + ms);
    tests.push({ file, name: data.name, ms });
    if (data.todo) todo++;
    else if (event.type === "test:pass") passed++;
    else {
      failed++;
      failures.push(`${file}: ${data.name}`);
    }
  }

  const byFile = [...files.entries()].sort((a, b) => b[1] - a[1]);
  const byTest = tests.sort((a, b) => b.ms - a.ms);

  yield `\nSlowest files (sum of their tests; over ${SLOW_FILE_MS / 1000}s is flagged)\n`;
  for (const [file, ms] of byFile.slice(0, SHOW))
    yield `${secs(ms)}  ${ms > SLOW_FILE_MS ? "SLOW " : "     "}${file}\n`;

  yield `\nSlowest tests (over ${SLOW_TEST_MS / 1000}s is flagged)\n`;
  for (const t of byTest.slice(0, SHOW))
    yield `${secs(t.ms)}  ${t.ms > SLOW_TEST_MS ? "SLOW " : "     "}${t.file}: ${t.name}\n`;

  const slowTests = byTest.filter((t) => t.ms > SLOW_TEST_MS).length;
  const slowFiles = byFile.filter(([, ms]) => ms > SLOW_FILE_MS).length;
  yield `\n${tests.length} tests in ${files.size} files: ${passed} pass, ${failed} fail, ${todo} todo. ${slowFiles} slow files, ${slowTests} slow tests.\n`;
  for (const f of failures) yield `FAILED  ${f}\n`;
  if (failed > 0) process.exitCode = 1;
}
