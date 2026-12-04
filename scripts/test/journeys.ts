// Browser journeys: `npm run test:journeys` (`supabase start` first).
//
// Builds the app (into .next-journeys, so the dev server's .next is untouched) and
// starts it (next start) pointed at the LOCAL Supabase stack, waits until it answers,
// runs tests/e2e/journeys/**/*.test.ts against it (BASE_URL), then stops it.
// A production build: pages don't compile mid-run, and memory stays flat (next dev
// grows past its limit over a full run and restarts, breaking whatever page is open).
// `--dev` uses next dev instead: no build, so quicker for a file or two.
// The build is reused when nothing it's made from has changed (src/, public/, the
// config files, package-lock.json, the app's settings); `--rebuild` builds anyway.
// Files run JOURNEY_CONCURRENCY at a time (default 4).
// The app gets only the local stack's address and keys: every outside service's
// settings are set empty, so nothing can send email, call the AI or reach production,
// even if a .env.local with real keys exists (values already in the environment win
// over .env files).
//
//   npm run test:journeys
//   npm run test:journeys -- tests/e2e/journeys/signIn.test.ts   # one file
//   npm run test:journeys -- --dev tests/e2e/journeys/signIn.test.ts   # one file, no build
//   BASE_URL=http://localhost:3000 npm run test:journeys          # use an app you started yourself
//   JOURNEY_CONCURRENCY=2 npm run test:journeys                    # fewer files at once
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { closeSync, existsSync, openSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = join(__dirname, "../..");
const PORT = Number(process.env.JOURNEY_PORT ?? 3140);
const DEV = process.argv.includes("--dev");
const DIST_DIR = ".next-journeys";
const REBUILD = process.argv.includes("--rebuild");
/** Test files run at once: each opens a browser; past ~6 the one app server becomes the bottleneck. */
const CONCURRENCY = Math.max(1, Number(process.env.JOURNEY_CONCURRENCY ?? 4) || 4);
/** What the build is made from, besides src/ and public/. */
const BUILD_INPUTS = [
  "package-lock.json",
  "next.config.mjs",
  "tailwind.config.ts",
  "postcss.config.mjs",
  "tsconfig.json",
];
/** Where the build records what it was made from (inside the build, so a deleted build has none). */
const SOURCE_STAMP = join(ROOT, DIST_DIR, "journey-source.sha256");

function walk(dir: string): string[] {
  if (!existsSync(join(ROOT, dir))) return [];
  return readdirSync(join(ROOT, dir)).flatMap((name) => {
    const p = join(dir, name);
    return statSync(join(ROOT, p)).isDirectory() ? walk(p) : [p];
  });
}

/** A fingerprint of everything the build is made from: same fingerprint, same build. */
function sourceFingerprint(env: NodeJS.ProcessEnv): string {
  const hash = createHash("sha256");
  for (const f of [...walk("src"), ...walk("public"), ...BUILD_INPUTS].sort()) {
    hash.update(f);
    hash.update(existsSync(join(ROOT, f)) ? readFileSync(join(ROOT, f)) : "(none)");
  }
  // The settings the app is built with (NEXT_PUBLIC_ values are baked into the browser code).
  for (const k of Object.keys(env)
    .filter((k) => k.startsWith("NEXT_"))
    .sort())
    hash.update(`${k}=${env[k]}`);
  return hash.digest("hex");
}

const named = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const files = named.length > 0 ? named : walk("tests/e2e/journeys").filter((f) => f.endsWith(".test.ts"));
if (files.length === 0) {
  console.log("No journey files.");
  process.exit(0);
}

let status: Record<string, string>;
try {
  status = JSON.parse(
    execFileSync("supabase", ["status", "-o", "json"], { cwd: ROOT, encoding: "utf8", stdio: "pipe" }),
  );
} catch {
  console.error("The local Supabase stack isn't running. Start Docker Desktop, then run `supabase start`.");
  process.exit(1);
}
const host = new URL(status.API_URL).hostname;
if (host !== "127.0.0.1" && host !== "localhost") {
  console.error(`Refusing to run journeys against ${status.API_URL}: only a local stack is allowed.`);
  process.exit(1);
}

const appEnv: NodeJS.ProcessEnv = {
  ...process.env,
  NEXT_PUBLIC_SUPABASE_URL: status.API_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: status.ANON_KEY,
  SUPABASE_SERVICE_ROLE_KEY: status.SERVICE_ROLE_KEY,
  // Outside services: empty, so the app can't use them (and a .env.local can't fill them in).
  RESEND_API_KEY: "",
  RESEND_FROM: "",
  ANTHROPIC_API_KEY: "",
  CRON_SECRET: "",
  NEXT_PUBLIC_SITE_URL: "",
  NEXT_PUBLIC_GA_ID: "",
  NEXT_TELEMETRY_DISABLED: "1",
  NEXT_DIST_DIR: DIST_DIR,
};

async function answers(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5_000) });
    return res.status < 500;
  } catch {
    return false;
  }
}

void (async () => {
  let baseUrl = process.env.BASE_URL?.replace(/\/$/, "");
  let app: ReturnType<typeof spawn> | null = null;
  const logPath = join(tmpdir(), `courtside-gm-journeys-${PORT}.log`);
  if (!baseUrl) {
    baseUrl = `http://localhost:${PORT}`;
    if (await answers(baseUrl)) {
      console.error(`Something is already answering on ${baseUrl}. Stop it, or set JOURNEY_PORT.`);
      process.exit(1);
    }
    // The app's output goes to a file: a pipe nobody reads while the tests run fills up and freezes the app.
    const logFd = openSync(logPath, "w");
    if (!DEV) {
      const fingerprint = sourceFingerprint(appEnv);
      const built = existsSync(join(ROOT, DIST_DIR, "BUILD_ID")) && existsSync(SOURCE_STAMP);
      if (!REBUILD && built && readFileSync(SOURCE_STAMP, "utf8") === fingerprint) {
        console.log(
          `Reusing the build in ${DIST_DIR}: nothing it's made from has changed (--rebuild to build anyway).`,
        );
      } else {
        console.log(`Building the app into ${DIST_DIR} (a few minutes)...`);
        const build = spawnSync(join(ROOT, "node_modules/.bin/next"), ["build", "--no-lint"], {
          cwd: ROOT,
          env: appEnv,
          stdio: ["ignore", logFd, logFd],
        });
        if (build.status !== 0) {
          console.error(`The build failed:\n${readFileSync(logPath, "utf8").slice(-3000)}`);
          process.exit(1);
        }
        writeFileSync(SOURCE_STAMP, fingerprint);
      }
    }
    app = spawn(join(ROOT, "node_modules/.bin/next"), [DEV ? "dev" : "start", "-p", String(PORT)], {
      cwd: ROOT,
      env: appEnv,
      stdio: ["ignore", logFd, logFd],
    });
    closeSync(logFd);
    const log = () => readFileSync(logPath, "utf8");
    const deadline = Date.now() + 120_000;
    while (!(await answers(baseUrl))) {
      if (app.exitCode !== null || Date.now() > deadline) {
        console.error(`The app didn't start:\n${log().slice(-3000)}`);
        app.kill();
        process.exit(1);
      }
      await new Promise((r) => setTimeout(r, 1_000));
    }
  }
  // Warm up: next dev compiles each page on first visit; do the common ones before the clock starts.
  // /results: a finished standard draft moves there, and its first compile (25 s under load) plus a
  // rebuild for another test's page outlasted the play driver's 30 s stuck limit.
  if (app && DEV) {
    for (const path of ["/", "/pools", "/play/cpu", "/draft", "/results", "/profile"])
      await answers(`${baseUrl}${path}`);
  }
  const run = spawnSync(
    join(ROOT, "node_modules/.bin/tsx"),
    ["--conditions=react-server", "--test", `--test-concurrency=${CONCURRENCY}`, ...files],
    {
      cwd: ROOT,
      stdio: "inherit",
      env: {
        ...process.env,
        BASE_URL: baseUrl,
        LOCAL_SUPABASE_STATUS: JSON.stringify(status),
      },
    },
  );
  app?.kill();
  process.exit(run.status ?? 1);
})();
