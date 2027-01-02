// The measures read straight from the code (architecture-standards §10), apart from coverage (coverage.ts, which
// needs a test run) and the mutation score (mutation.ts, run by hand). Each is a count or a percentage that
// may only move the good way.
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { isMeasuredSource } from "./coverage";
import { handStyledStrings, inKitRuleScope, kitExceptionFiles, kitRuleRegex, layerExceptionFiles } from "./kitClasses";
import { undocumentedFolders } from "./folderDocs";
import { hardCodedColors, inColorScope } from "./hardCodedColors";
import { modeBranchesIn } from "./modeBranches";
import { MUTATION_REPORT, mutationSummary } from "./mutationReport";
import type { Measure } from "./ratchet";

/** coding-standards §4 and react-standards §1: over these, a file holds more than one thing. */
export const SIZE_LIMITS = { component: 250, page: 300, file: 400 } as const;

const count = (name: string, current: number): Measure => ({ name, current, direction: "ceiling", unit: "count" });

function walk(root: string, dir: string): string[] {
  return readdirSync(join(root, dir)).flatMap((name) => {
    const path = join(dir, name);
    return statSync(join(root, path)).isDirectory() ? walk(root, path) : [path];
  });
}

const lineCount = (text: string) => (text.endsWith("\n") ? text.split("\n").length - 1 : text.split("\n").length);

/** Files over their size limit: components over 250 lines, pages over 300, any source file over 400. */
export function oversizedFiles(sources: { path: string; text: string }[]): {
  components: string[];
  pages: string[];
  files: string[];
} {
  const over = (limit: number, pick: (path: string) => boolean) =>
    sources.filter((s) => pick(s.path) && lineCount(s.text) > limit).map((s) => s.path);
  return {
    components: over(SIZE_LIMITS.component, (p) => p.startsWith("src/components/") && p.endsWith(".tsx")),
    pages: over(SIZE_LIMITS.page, (p) => p.startsWith("src/app/") && /\/page\.tsx$/.test(p)),
    files: over(SIZE_LIMITS.file, () => true),
  };
}

/** `eslint-disable` comments in the source: each turns a rule off for a line or a file. */
export const disableComments = (text: string): number => (text.match(/eslint-disable/g) ?? []).length;

/** Actions in tests/INVENTORY.md missing a tested path (happy, sad or invalid), from its summary line. */
export function actionsMissingAPath(inventory: string): number {
  const m = /^\*\*\d+ actions: \d+ have all three paths, (\d+) are missing at least one/m.exec(inventory);
  return m ? Number(m[1]) : Number.NaN;
}

/** Open items in docs/standards/violations.md (`- [ ]`). */
export const openViolations = (text: string): number => (text.match(/^- \[ \]/gm) ?? []).length;

/** Duplicated code by jscpd (`.jscpd.json`: TypeScript in src/, generated files left out). */
export function duplication(root: string): { clones: number; percentage: number } {
  const run = spawnSync(join(root, "node_modules/.bin/jscpd"), [], { cwd: root, encoding: "utf8" });
  if (run.status !== 0) throw new Error(`jscpd failed: ${run.stderr || run.stdout}`);
  const report = JSON.parse(readFileSync(join(root, "coverage/jscpd/jscpd-report.json"), "utf8")) as {
    statistics: { total: { clones: number; percentage: number } };
  };
  return report.statistics.total;
}

/** The files behind the counts, for `--files`. */
export interface CodeDetails {
  oversized: ReturnType<typeof oversizedFiles>;
  /** Mode branches per file, most first. */
  modeBranches: [string, number][];
}

/** Every measure read from the code, for the ratchet, and the files behind them. */
export function codeMeasures(root: string): { measures: Measure[]; details: CodeDetails } {
  const read = (path: string) => readFileSync(join(root, path), "utf8");
  const sources = walk(root, "src")
    .filter(isMeasuredSource)
    .map((path) => ({ path, text: read(path) }));
  const sizes = oversizedFiles(sources);
  const eslintrc = read(".eslintrc.json");
  const kitRe = kitRuleRegex(eslintrc);
  const docsLeft = undocumentedFolders(root);
  const dup = duplication(root);
  const branches = sources.map((s) => [s.path, modeBranchesIn(s.path, s.text).length] as [string, number]);
  const measures: Measure[] = [
    count(
      "modeBranches",
      branches.reduce((n, [, b]) => n + b, 0),
    ),
    count("size.componentsOver250", sizes.components.length),
    count("size.pagesOver300", sizes.pages.length),
    count("size.filesOver400", sizes.files.length),
    count("duplication.clones", dup.clones),
    { name: "duplication.percentLines", current: dup.percentage, direction: "ceiling", unit: "percent" },
    count("lint.layerExceptions", layerExceptionFiles(eslintrc).length),
    count("kit.exceptionFiles", kitExceptionFiles(eslintrc).length),
    count(
      "kit.handStyledStrings",
      sources.filter((s) => inKitRuleScope(s.path)).reduce((n, s) => n + handStyledStrings(s.path, s.text, kitRe), 0),
    ),
    count(
      "colors.hardCoded",
      sources.filter((s) => inColorScope(s.path)).reduce((n, s) => n + hardCodedColors(s.path, s.text), 0),
    ),
    count(
      "lint.disableComments",
      sources.reduce((n, s) => n + disableComments(s.text), 0),
    ),
    count("violations.open", openViolations(read("docs/standards/violations.md"))),
    count("inventory.actionsMissingAPath", actionsMissingAPath(read("tests/INVENTORY.md"))),
    count("docs.foldersWithoutDoc", docsLeft.missing.length),
    count("docs.foldersWithPartialDoc", docsLeft.partial.length),
  ];
  // The mutation score, from the last full run's report (npm run mutation -- --write); none until there's one.
  const report = existsSync(join(root, MUTATION_REPORT)) ? mutationSummary(read(MUTATION_REPORT)) : null;
  if (report)
    measures.push({
      name: "mutation.domain.score",
      current: report.score,
      direction: "floor",
      unit: "percent",
      noise: 0.5,
    });
  const modeBranches = branches.filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  return { measures, details: { oversized: sizes, modeBranches } };
}
