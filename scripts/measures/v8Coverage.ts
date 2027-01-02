// Reads the raw coverage V8 writes for each test process (NODE_V8_COVERAGE, set by `scripts/test/run.ts --coverage`)
// and answers one question per code point: did any process run it? V8 reports nested ranges with a count each; the
// innermost range holding a position has that position's count (V8 leaves out a block whose count matches its
// parent's, so the parent's count is then the right one). Positions in the TypeScript are found in the JavaScript
// tsx actually ran through the source map Node keeps with the coverage.
import { readdirSync, readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { GREATEST_LOWER_BOUND, LEAST_UPPER_BOUND, TraceMap, generatedPositionFor } from "@jridgewell/trace-mapping";
import type { CodePoints, Pos } from "./codePoints";
import type { Counts } from "./coverage";

interface Range {
  startOffset: number;
  endOffset: number;
  count: number;
}

/** One process's run of one file: V8's ranges, over the code it ran, and the map back to the source. */
export interface FileRun {
  ranges: Range[];
  map: TraceMap;
  source: string;
  /** Offset of each generated line's first character. */
  lineStarts: number[];
}

interface Script {
  url: string;
  functions: { ranges: Range[] }[];
}

interface CachedMap {
  lineLengths: number[];
  data: ConstructorParameters<typeof TraceMap>[0];
}

interface ProcessCoverage {
  result: Script[];
  "source-map-cache"?: Record<string, CachedMap>;
}

/** One script's ranges from a process's coverage, with the source map Node cached for it. */
export function fileRun(script: Script, cached: CachedMap): FileRun {
  const map = new TraceMap(cached.data);
  const lineStarts: number[] = [];
  let offset = 0;
  for (const length of cached.lineLengths) {
    lineStarts.push(offset);
    offset += length + 1;
  }
  return {
    ranges: script.functions.flatMap((f) => f.ranges),
    map,
    source: map.sources.find((s) => s === script.url) ?? map.sources[0] ?? script.url,
    lineStarts,
  };
}

/** Every process's runs of each file under `root/src`, by path from `root` (`src/domain/rng.ts`). */
export function readRuns(root: string, dir: string): Map<string, FileRun[]> {
  // Node reports each script by its real path (on a Mac, /private/var… for a temp folder reached through /var).
  const prefix = `${pathToFileURL(realpathSync(root)).href}/`;
  const runs = new Map<string, FileRun[]>();
  for (const name of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
    const cov = JSON.parse(readFileSync(join(dir, name), "utf8")) as ProcessCoverage;
    for (const script of cov.result) {
      if (!script.url.startsWith(`${prefix}src/`)) continue;
      const cached = cov["source-map-cache"]?.[script.url];
      if (!cached) continue;
      const path = decodeURIComponent(script.url.slice(prefix.length));
      runs.set(path, [...(runs.get(path) ?? []), fileRun(script, cached)]);
    }
  }
  return runs;
}

/** How often one run executed the code at a source position (0 if it maps to nothing the run holds). */
export function countAt(run: FileRun, pos: Pos): number {
  let gen = generatedPositionFor(run.map, { source: run.source, ...pos, bias: LEAST_UPPER_BOUND });
  if (gen.line === null)
    gen = generatedPositionFor(run.map, { source: run.source, ...pos, bias: GREATEST_LOWER_BOUND });
  if (gen.line === null || gen.column === null) return 0;
  const offset = (run.lineStarts[gen.line - 1] ?? 0) + gen.column;
  let best: Range | null = null;
  for (const r of run.ranges)
    if (
      r.startOffset <= offset &&
      offset < r.endOffset &&
      (!best || r.endOffset - r.startOffset < best.endOffset - best.startOffset)
    )
      best = r;
  return best?.count ?? 0;
}

const tally = (points: Pos[], runs: FileRun[]): Counts => ({
  hit: points.filter((p) => runs.some((run) => countAt(run, p) > 0)).length,
  total: points.length,
});

/** A file's coverage: of its code points, how many any run executed. */
export function fileCoverage(
  points: CodePoints,
  runs: FileRun[],
): { lines: Counts; functions: Counts; branches: Counts } {
  return {
    lines: tally(points.lines, runs),
    functions: tally(points.functions, runs),
    branches: tally(points.branches, runs),
  };
}
