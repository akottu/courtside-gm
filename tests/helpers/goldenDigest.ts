/**
 * Golden digests: many seeded games played through the real engine, hashed.
 * Identical digest = identical behavior.
 *
 * Each golden is split into PARTS test files (game i belongs to part i % PARTS)
 * so the parts run in parallel. A golden script run by hand prints every
 * part's digest and the digest of all games together, from one play-through:
 *
 *   npx tsx tests/helpers/cpuGameGolden.ts
 *
 * When a change is meant to alter results, re-record all the part digests from
 * that output, with a dated note saying what changed and why.
 */
import { createHash } from "node:crypto";

export const PARTS = 4;

export interface Golden<J> {
  jobs: J[];
  play: (job: J) => string;
}

/** sha256 over the games of one part, in order. */
export function partDigest<J>(golden: Golden<J>, part: number): string {
  const h = createHash("sha256");
  golden.jobs.forEach((job, i) => {
    if (i % PARTS === part) h.update(golden.play(job));
  });
  return h.digest("hex");
}

/** For a golden script run by hand: prints each part's digest and the digest of all games in order. */
export function goldenMain<J>(golden: Golden<J>, label: string): void {
  const all = createHash("sha256");
  const parts = Array.from({ length: PARTS }, () => createHash("sha256"));
  golden.jobs.forEach((job, i) => {
    const played = golden.play(job);
    all.update(played);
    parts[i % PARTS].update(played);
  });
  parts.forEach((h, i) => console.log(`part ${i + 1} of ${PARTS}: ${h.digest("hex")}`));
  console.log(golden.jobs.length, label, "digest", all.digest("hex"));
}
