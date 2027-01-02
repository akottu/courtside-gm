// The numbers the code is held to (architecture-standards §10), checked against measures.json, where each has a
// floor or a ceiling that only moves the good way.
//
//   tsx scripts/measures/measures.ts              # every measure: the code's, and coverage from the last
//                                                 # `tsx scripts/test/run.ts --coverage` (npm run test:coverage)
//   tsx scripts/measures/measures.ts --code       # only the measures read from the code
//   tsx scripts/measures/measures.ts --coverage   # only coverage
//   tsx scripts/measures/measures.ts --write      # lock in what got better (never lowers a limit)
//   tsx scripts/measures/measures.ts --files      # also list the files behind the size, coverage and branch counts
//
// Fails when a measure is worse than its limit, and when one is better by a step (a tenth of a point, or one) and
// its limit hasn't been moved up to it: run with --write and commit measures.json.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { codeMeasures } from "./codeMeasures";
import { coverageMeasures, percent, readLayerCoverage } from "./coverage";
import { describe, judge, ratchetLimits, type Direction, type Measure, type Verdict } from "./ratchet";

const ROOT = join(__dirname, "../..");
const FILE = join(ROOT, "measures.json");

/** measures.json: each measure's limit (a floor or a ceiling) and its value when it was first recorded. */
export interface MeasuresFile {
  $comment: string;
  measures: Record<string, { floor?: number; ceiling?: number; baseline: number; since: string }>;
}

const args = process.argv.slice(2);
const write = args.includes("--write");
const onlyCode = args.includes("--code");
const onlyCoverage = args.includes("--coverage");
const listFiles = args.includes("--files");

const stored: MeasuresFile = JSON.parse(readFileSync(FILE, "utf8"));
const limitOf = (name: string, direction: Direction) => stored.measures[name]?.[direction];

const measures: Measure[] = [];
if (!onlyCoverage) {
  const code = codeMeasures(ROOT);
  measures.push(...code.measures);
  if (listFiles) {
    const { oversized, modeBranches } = code.details;
    console.log(`Components over 250 lines:\n  ${oversized.components.join("\n  ")}`);
    console.log(`Pages over 300 lines:\n  ${oversized.pages.join("\n  ")}`);
    console.log(`Files over 400 lines:\n  ${oversized.files.join("\n  ")}`);
    console.log(
      `Mode branches by file:\n  ${modeBranches.map(([f, n]) => `${String(n).padStart(3)}  ${f}`).join("\n  ")}\n`,
    );
  }
}
if (!onlyCode) {
  const rows = readLayerCoverage(ROOT);
  if (!rows) {
    console.error("No coverage run to read (coverage/group-*.info). Run `npm run test:coverage` first.");
    process.exit(1);
  }
  measures.push(...coverageMeasures(rows.summary));
  if (listFiles) {
    console.log("Least-covered files a test reaches (lines):");
    for (const f of rows.files
      .filter((f) => f.reached)
      .sort((a, b) => percent(a.lines) - percent(b.lines))
      .slice(0, 25))
      console.log(`  ${percent(f.lines).toFixed(1).padStart(5)}%  ${f.path}`);
    console.log("");
  }
  console.log(
    "Coverage by layer (files a test reaches, lines, branches, functions; unreached files count as uncovered):",
  );
  for (const r of rows.summary)
    console.log(
      `  ${r.layer.padEnd(11)} files ${`${r.files.hit}/${r.files.total}`.padStart(8)}   ` +
        (["lines", "branches", "functions"] as const)
          .map((k) => `${k} ${percent(r[k]).toFixed(1).padStart(5)}%`)
          .join("   "),
    );
  console.log("");
}

const verdicts: Verdict[] = measures.map((m) => judge(m, limitOf(m.name, m.direction)));
for (const v of verdicts) console.log(`${v.status === "ok" ? "  " : v.status === "worse" ? "✗ " : "↑ "}${describe(v)}`);

if (write) {
  const today = new Date().toISOString().slice(0, 10);
  const next = ratchetLimits(verdicts);
  for (const v of verdicts) {
    const old = stored.measures[v.name];
    stored.measures[v.name] = {
      [v.direction]: next[v.name],
      baseline: old?.baseline ?? v.next,
      since: old?.since ?? today,
    };
  }
  stored.measures = Object.fromEntries(Object.entries(stored.measures).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(FILE, `${JSON.stringify(stored, null, 2)}\n`);
  const moved = verdicts.filter((v) => v.status === "better").length;
  console.log(`\nmeasures.json: ${moved} limit${moved === 1 ? "" : "s"} moved.`);
}

const worse = verdicts.filter((v) => v.status === "worse");
const better = verdicts.filter((v) => v.status === "better");
if (worse.length > 0 || (!write && better.length > 0)) {
  console.log(
    `\n${worse.length} measure${worse.length === 1 ? "" : "s"} got worse; ${better.length} got better without moving the limit.`,
  );
  process.exit(1);
}
