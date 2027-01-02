// Coverage per layer, over every source file in src/, not just the ones a test happens to load. What counts is
// read from the code (codePoints.ts: functions, branch arms, statement lines), and whether a test ran it from the
// raw V8 coverage the test run leaves in coverage/v8 (`tsx scripts/test/run.ts --coverage`; v8Coverage.ts). A file
// no test loaded counts in full, none of it covered.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { codePoints } from "./codePoints";
import type { Measure } from "./ratchet";
import { fileCoverage, readRuns } from "./v8Coverage";

/** How many of something there are, and how many a test ran. */
export interface Counts {
  hit: number;
  total: number;
}

/** Where the test run leaves its raw coverage. */
export const V8_DIR = "coverage/v8";

/** The layers of architecture-standards §1, by folder; the first match wins, so `app/api` comes before `app`. */
export const LAYERS: { name: string; folder: string }[] = [
  { name: "api", folder: "src/app/api/" },
  { name: "app", folder: "src/app/" },
  { name: "components", folder: "src/components/" },
  { name: "hooks", folder: "src/hooks/" },
  { name: "data", folder: "src/data/" },
  { name: "server", folder: "src/server/" },
  { name: "domain", folder: "src/domain/" },
  { name: "content", folder: "src/content/" },
];

/** Which layer a source path belongs to, or null if it's in none. */
export const layerOf = (path: string): string | null => LAYERS.find((l) => path.startsWith(l.folder))?.name ?? null;

/** Code people write: TypeScript in src/, without type declarations or the generated pool data. */
export const isMeasuredSource = (path: string): boolean =>
  /\.tsx?$/.test(path) && !path.endsWith(".d.ts") && !/\.generated\.ts$/.test(path) && layerOf(path) !== null;

export interface LayerCoverage {
  layer: string;
  files: Counts;
  lines: Counts;
  functions: Counts;
  branches: Counts;
}

const plus = (a: Counts, b: Counts): Counts => ({ hit: a.hit + b.hit, total: a.total + b.total });
const zero = (): Counts => ({ hit: 0, total: 0 });

/** One source file's numbers, and whether any test loaded it. */
export interface SourceCoverage {
  path: string;
  reached: boolean;
  lines: Counts;
  functions: Counts;
  branches: Counts;
}

type FileCounts = { lines: Counts; functions: Counts; branches: Counts };

/** Totals per layer (and "all"), from each reached file's counts and the list of every measured source file. */
export function layerCoverage(
  sources: string[],
  covered: (path: string) => FileCounts | null,
  readSource: (path: string) => string,
): { summary: LayerCoverage[]; files: SourceCoverage[] } {
  const byLayer = new Map<string, LayerCoverage>();
  const total: LayerCoverage = { layer: "all", files: zero(), lines: zero(), functions: zero(), branches: zero() };
  const files: SourceCoverage[] = [];
  for (const path of sources.filter(isMeasuredSource)) {
    const layer = layerOf(path)!;
    const row = byLayer.get(layer) ?? { layer, files: zero(), lines: zero(), functions: zero(), branches: zero() };
    byLayer.set(layer, row);
    const reached = covered(path);
    const counts = reached ?? unreached(path, readSource(path));
    files.push({ path, reached: !!reached, ...counts });
    // A file of types alone has nothing to run, and its imports are erased, so no test can load it: it isn't counted.
    const runs = counts.lines.total + counts.functions.total + counts.branches.total > 0;
    for (const target of [row, total]) {
      target.files = plus(target.files, { hit: reached ? 1 : 0, total: runs || reached ? 1 : 0 });
      target.lines = plus(target.lines, counts.lines);
      target.functions = plus(target.functions, counts.functions);
      target.branches = plus(target.branches, counts.branches);
    }
  }
  const summary = [...LAYERS.map((l) => byLayer.get(l.name)).filter((r): r is LayerCoverage => !!r), total];
  return { summary, files };
}

/** A file no test loaded: all its code points, none covered. */
function unreached(path: string, text: string): FileCounts {
  const points = codePoints(path, text);
  const none = (list: unknown[]): Counts => ({ hit: 0, total: list.length });
  return { lines: none(points.lines), functions: none(points.functions), branches: none(points.branches) };
}

export const percent = (c: Counts): number => (c.total === 0 ? 100 : (100 * c.hit) / c.total);

/** How far coverage of the same code can move between two runs, in points (see Measure.noise). */
export const COVERAGE_NOISE = 0.1;

/** Each layer's four numbers as ratcheted measures: files a test reaches, lines, branches, functions. */
export function coverageMeasures(rows: LayerCoverage[]): Measure[] {
  return rows.flatMap((r) =>
    (["files", "lines", "branches", "functions"] as const).map((kind) => ({
      name: `coverage.${r.layer}.${kind}`,
      current: percent(r[kind]),
      direction: "floor" as const,
      unit: "percent" as const,
      noise: COVERAGE_NOISE,
    })),
  );
}

function walk(root: string, dir: string): string[] {
  return readdirSync(join(root, dir)).flatMap((name) => {
    const path = join(dir, name);
    return statSync(join(root, path)).isDirectory() ? walk(root, path) : [path];
  });
}

/** Reads the last coverage run under `root` and totals it per layer; null if there's no run to read. */
export function readLayerCoverage(root: string): ReturnType<typeof layerCoverage> | null {
  const dir = join(root, V8_DIR);
  if (!existsSync(dir) || readdirSync(dir).length === 0) return null;
  const runs = readRuns(root, dir);
  const read = (path: string) => readFileSync(join(root, path), "utf8");
  const covered = (path: string) => {
    const fileRuns = runs.get(path);
    return fileRuns ? fileCoverage(codePoints(path, read(path)), fileRuns) : null;
  };
  return layerCoverage(walk(root, "src"), covered, read);
}
