/**
 * Every API route refuses callers without valid credentials, unless it's on
 * the approved public list in docs/standards/architecture-standards.md §2.
 * A new route that forgets to authenticate fails here; so does a public
 * route that isn't documented.
 *
 * Loads the real route handlers (needs `--conditions=react-server`, which
 * `npm test` passes). The network is faked: the sign-in service rejects every
 * token, and any other request fails the test.
 */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const METHODS = ["GET", "POST", "PATCH", "PUT", "DELETE"] as const;
type Method = (typeof METHODS)[number];
type Handler = (request: Request) => Promise<Response>;

const SUPABASE_URL = "http://supabase.test";
const CRON_SECRET = "cron-test-secret";

/** `/api/match` for src/app/api/match/route.ts. */
function routeFiles(dir = "src/app/api"): { path: string; file: string }[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return routeFiles(p);
    return name === "route.ts" ? [{ path: "/" + dir.replace(/^src\/app\//, ""), file: p }] : [];
  });
}

/** The approved public endpoints table: path → methods (all methods when the row names none). */
function approvedPublic(): Map<string, Method[] | "all"> {
  const doc = readFileSync("docs/standards/architecture-standards.md", "utf8");
  const section = doc.slice(doc.indexOf("**Approved public endpoints**"));
  const table = section.slice(0, section.indexOf("\n---"));
  const out = new Map<string, Method[] | "all">();
  for (const m of Array.from(table.matchAll(/^\| `(\/api\/[^`]+)`(?: \(([A-Z, ]+)\))? \|/gm))) {
    out.set(m[1], m[2] ? (m[2].split(/,\s*/) as Method[]) : "all");
  }
  return out;
}

const calls: string[] = [];
const realFetch = globalThis.fetch;
before(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = SUPABASE_URL;
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-key";
  process.env.CRON_SECRET = CRON_SECRET;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input instanceof Request ? input.url : input);
    calls.push(url);
    if (url.startsWith(`${SUPABASE_URL}/auth/v1/user`)) {
      return Response.json({ code: 401, msg: "invalid JWT" }, { status: 401 });
    }
    throw new Error(`unexpected network call in a guard test: ${url}`);
  }) as typeof fetch;
});
after(() => {
  globalThis.fetch = realFetch;
});

async function handlers(file: string): Promise<[Method, Handler][]> {
  const mod = (await import("@/" + file.slice("src/".length, -".ts".length))) as Record<string, unknown>;
  return METHODS.filter((m) => typeof mod[m] === "function").map((m) => [m, mod[m] as Handler]);
}

function request(path: string, method: Method, headers: Record<string, string> = {}): Request {
  // A body naming a match, so routes that check the body first still reach the credentials check.
  const init: RequestInit = { method, headers: { "content-type": "application/json", ...headers } };
  if (method !== "GET") init.body = JSON.stringify({ matchId: "00000000-0000-0000-0000-000000000000" });
  return new Request(`http://localhost${path}`, init);
}

async function expectRefused(res: Response, what: string) {
  assert.ok(res.status === 401 || res.status === 403, `${what}: status ${res.status}`);
  const body = (await res.json()) as { error?: unknown };
  assert.equal(typeof body.error, "string", `${what}: errors are { error }`);
}

const isCron = (file: string) => /cronAuthError\(/.test(readFileSync(file, "utf8"));

/**
 * Known gaps, each tracked in docs/standards/violations.md. Remove an entry
 * when it's fixed (the last test fails until you do).
 */
const KNOWN_GAPS = new Set(["GET /api/tournament"]); // public and writes; decided in Phase 5.6

function skipped(path: string, method: Method): boolean {
  const pub = approvedPublic().get(path);
  return pub === "all" || Boolean(pub?.includes(method)) || KNOWN_GAPS.has(`${method} ${path}`);
}

test("every public endpoint in the standards is a real route", () => {
  const routes = new Set(routeFiles().map((r) => r.path));
  for (const path of Array.from(approvedPublic().keys())) assert.ok(routes.has(path), `${path} is listed but missing`);
});

test("every other route refuses a caller with no credentials", async () => {
  let checked = 0;
  for (const { path, file } of routeFiles()) {
    for (const [method, handler] of await handlers(file)) {
      if (skipped(path, method)) continue;
      await expectRefused(await handler(request(path, method)), `${method} ${path}`);
      checked++;
    }
  }
  assert.ok(checked >= 15, `only ${checked} handlers checked`);
});

test("signed-in routes refuse a token the sign-in service rejects", async () => {
  for (const { path, file } of routeFiles()) {
    if (isCron(file)) continue;
    for (const [method, handler] of await handlers(file)) {
      if (skipped(path, method)) continue;
      calls.length = 0;
      const res = await handler(request(path, method, { authorization: "Bearer not-a-real-token" }));
      await expectRefused(res, `${method} ${path} with a bad token`);
    }
  }
});

test("cron routes run only with the cron secret, and refuse everything when it isn't set", async () => {
  const cron = routeFiles().filter((r) => isCron(r.file));
  assert.ok(cron.length >= 4, "the cron jobs are found");
  for (const { path, file } of cron) {
    for (const [method, handler] of await handlers(file)) {
      await expectRefused(
        await handler(request(path, method, { authorization: "Bearer wrong" })),
        `${method} ${path} wrong secret`,
      );
      delete process.env.CRON_SECRET;
      try {
        const res = await handler(request(path, method, { authorization: `Bearer ${CRON_SECRET}` }));
        assert.equal(res.status, 500, `${method} ${path} without CRON_SECRET`);
      } finally {
        process.env.CRON_SECRET = CRON_SECRET;
      }
    }
  }
});

test("each known gap is still open (take it off KNOWN_GAPS once it's fixed)", async () => {
  for (const gap of Array.from(KNOWN_GAPS)) {
    const [method, path] = gap.split(" ") as [Method, string];
    const route = routeFiles().find((r) => r.path === path);
    assert.ok(route, `${path} exists`);
    const handler = (await handlers(route.file)).find(([m]) => m === method)?.[1];
    assert.ok(handler, `${gap} exists`);
    const res = await handler(request(path, method));
    assert.ok(res.status !== 401 && res.status !== 403, `${gap} now refuses: remove it from KNOWN_GAPS`);
  }
});
