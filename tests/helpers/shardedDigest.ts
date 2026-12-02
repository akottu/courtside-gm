/**
 * Golden digests, split across processes so they take seconds, not half a minute.
 *
 * A golden script lists its games (`jobs`) and plays one (`play` → a string).
 * The digest is sha256 over every game's string in list order. Shards play
 * every n-th game in their own process; the parent feeds the strings into the
 * hash in the original order, so the digest is byte-for-byte what one process
 * playing them all would print (`npx tsx <script>` still does that).
 *
 * Each shard is a fresh process, so nothing else in the test run can touch the
 * seeds or caches the games depend on.
 */
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { availableParallelism } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const ROOT = join(__dirname, "../..");
const TSX = join(ROOT, "node_modules/.bin/tsx");

export interface Golden<J> {
  jobs: J[];
  play: (job: J) => string;
}

/** Call at the bottom of a golden script: `--shard i --of n` prints that shard's games, one per line; no flags prints the digest. */
export function goldenMain<J>(golden: Golden<J>, label: string): void {
  const args = process.argv.slice(2);
  const at = args.indexOf("--shard");
  if (at >= 0) {
    const shard = Number(args[at + 1]);
    const of = Number(args[args.indexOf("--of") + 1]);
    const out: string[] = [];
    golden.jobs.forEach((job, i) => {
      if (i % of === shard) out.push(golden.play(job));
    });
    process.stdout.write(out.join("\n") + "\n");
    return;
  }
  const h = createHash("sha256");
  for (const job of golden.jobs) h.update(golden.play(job));
  console.log(golden.jobs.length, label, "digest", h.digest("hex"));
}

/** Plays a golden script across `shards` processes and returns "<n> <label> digest <hex>", as the script alone prints. */
export async function shardedDigest(script: string, label: string, shards = Math.min(6, availableParallelism())) {
  const run = promisify(execFile);
  const outputs = await Promise.all(
    Array.from({ length: shards }, (_, i) =>
      run(TSX, [join(ROOT, script), "--shard", String(i), "--of", String(shards)], {
        cwd: ROOT,
        encoding: "utf8",
        maxBuffer: 512 * 1024 * 1024,
      }).then((r) => r.stdout.split("\n").filter((l) => l.length > 0)),
    ),
  );
  const h = createHash("sha256");
  // Game i was played by shard i % shards, as its (i / shards)-th line.
  let n = 0;
  for (let line = outputs[0][0]; line !== undefined; line = outputs[n % shards][Math.floor(n / shards)]) {
    h.update(line);
    n++;
  }
  return `${n} ${label} digest ${h.digest("hex")}`;
}
