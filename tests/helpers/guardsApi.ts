/**
 * Shared setup for the credential-guard tests (tests/api/guards/) and the
 * /api/notifications tests (tests/api/notifications/), against the local
 * Supabase stack.
 *
 * - Route discovery: every route file under src/app/api, its handlers, and the
 *   approved public list from docs/standards/architecture-standards.md §2.
 * - A watch on the local stack: what a route asked the database to change, and
 *   whether it tried to reach anything off this machine.
 * - Tokens the real sign-in service rejects (tampered, expired).
 * - Starting states for notifications: notifications, matches and group drafts.
 *
 * Call useLocalStack() and watchStack() before importing a route.
 */
import { createHmac, randomUUID } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { useLocalStack, type TestPlayer } from "./localSupabase";

// ── Route discovery ──────────────────────────────────────────────────────────

export const METHODS = ["GET", "POST", "PATCH", "PUT", "DELETE"] as const;
export type Method = (typeof METHODS)[number];
export type Handler = (request: Request) => Promise<Response>;

export interface RouteFile {
  /** `/api/match` for src/app/api/match/route.ts. */
  path: string;
  /** `src/app/api/match/route.ts`. */
  file: string;
}

/** Every route file under src/app/api. */
export function routeFiles(dir = "src/app/api"): RouteFile[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return routeFiles(p);
    return name === "route.ts" ? [{ path: "/" + dir.replace(/^src\/app\//, ""), file: p }] : [];
  });
}

/** The approved public endpoints table: path → methods (all methods when the row names none). */
export function approvedPublic(): Map<string, Method[] | "all"> {
  const doc = source("docs/standards/architecture-standards.md");
  const section = doc.slice(doc.indexOf("**Approved public endpoints**"));
  const table = section.slice(0, section.indexOf("\n---"));
  const out = new Map<string, Method[] | "all">();
  for (const m of Array.from(table.matchAll(/^\| `(\/api\/[^`]+)`(?: \(([A-Z, ]+)\))? \|/gm))) {
    out.set(m[1], m[2] ? (m[2].split(/,\s*/) as Method[]) : "all");
  }
  return out;
}

/**
 * Known gaps, each tracked in docs/standards/violations.md: handlers that answer
 * callers without credentials but aren't on the approved public list. Remove an
 * entry when it's fixed (tests/api/guards/knownGaps.test.ts fails until you do).
 */
export const KNOWN_GAPS = new Set<string>([]); // none open (GET /api/tournament was removed with /tournament)

const sources = new Map<string, string>();
/** A file's text, read once per process (the scans below read each route several times). */
const source = (file: string) => {
  if (!sources.has(file)) sources.set(file, readFileSync(file, "utf8"));
  return sources.get(file)!;
};
/** Cron jobs: guarded by the cron secret, not by sign-in. */
export const isCron = (file: string) => /cronAuthError\(/.test(source(file));
/** Admin pages' routes: signed in and listed in `admins`. */
export const isAdmin = (file: string) => /requireAdmin\(|from\("admins"\)/.test(source(file));
/** Routes a group-draft guest can call with X-Guest-Id / X-Guest-Token instead of signing in. */
export const acceptsGuests = (file: string) => /x-guest-token|authedUserOrGuest\(/.test(source(file));

export function isPublic(path: string, method: Method): boolean {
  const pub = approvedPublic().get(path);
  return pub === "all" || Boolean(pub?.includes(method));
}

export interface RouteHandler {
  /** `POST /api/match`. */
  label: string;
  path: string;
  method: Method;
  file: string;
}

/**
 * Every handler every route file exports, read from the source so tests can be
 * named per handler before anything is imported. (tests/api/guards/publicList
 * checks this matches what the modules really export.)
 */
export function routeHandlers(): RouteHandler[] {
  return routeFiles().flatMap(({ path, file }) =>
    Array.from(source(file).matchAll(/^export (?:async function|const) (GET|POST|PATCH|PUT|DELETE)\b/gm)).map((m) => ({
      label: `${m[1]} ${path}`,
      path,
      method: m[1] as Method,
      file,
    })),
  );
}

/** The route module's real handler. Import after useLocalStack(). */
export async function handlerOf(route: RouteHandler): Promise<Handler> {
  const mod = (await import("@/" + route.file.slice("src/".length, -".ts".length))) as Record<string, unknown>;
  const handler = mod[route.method];
  if (typeof handler !== "function") throw new Error(`${route.label} isn't exported`);
  return handler as Handler;
}

/** Handlers that must refuse a caller without credentials: not public, not a known gap. */
export const guarded = () => routeHandlers().filter((h) => !isPublic(h.path, h.method) && !KNOWN_GAPS.has(h.label));

/** Guarded handlers that identify the caller by sign-in (not the cron secret). */
export const signedIn = () => guarded().filter((h) => !isCron(h.file));

/** Runs `fn` with CRON_SECRET set to `secret` (or unset, for undefined), then puts it back. */
export async function withCronSecret<T>(secret: string | undefined, fn: () => Promise<T>): Promise<T> {
  const before = process.env.CRON_SECRET;
  if (secret === undefined) delete process.env.CRON_SECRET;
  else process.env.CRON_SECRET = secret;
  try {
    return await fn();
  } finally {
    if (before === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = before;
  }
}

/**
 * A request to a route. The body names a match (and carries bids), so routes
 * that read the body before the credentials still reach the credentials check.
 */
export function guardRequest(path: string, method: Method, headers: Record<string, string> = {}): NextRequest {
  const body = method === "GET" ? undefined : JSON.stringify({ matchId: randomUUID(), bids: [] });
  // A NextRequest, which plain-Request handlers accept too: some routes read `request.nextUrl`.
  return new NextRequest(`http://localhost${path}`, {
    method,
    headers: { "content-type": "application/json", ...headers },
    body,
  });
}

/** The response refuses the caller: 401 or 403, with `{ error }` and nothing else. */
export async function assertRefused(res: Response, what: string) {
  assert.ok(res.status === 401 || res.status === 403, `${what}: status ${res.status}, expected 401 or 403`);
  const json = (await res.json()) as Record<string, unknown>;
  assert.deepEqual(Object.keys(json), ["error"], `${what}: errors are exactly { error }`);
  assert.equal(typeof json.error, "string", `${what}: error is text`);
}

// ── Watching the local stack ─────────────────────────────────────────────────

export interface StackWatch {
  /** Requests since the last reset() that could change the database: anything to the stack but GET/HEAD. */
  writes(): string[];
  /** Requests since the last reset() to anywhere off this machine (each was refused). */
  outside(): string[];
  reset(): void;
  /**
   * Runs `fn` with the database unreachable: every request to the stack except
   * sign-in (/auth/v1) is answered with an error without reaching it, so
   * nothing can be written even if a guard under test is broken; tokens are
   * still checked by the real sign-in service. (An error response, not a thrown
   * one: supabase-js retries thrown reads with a 1 s, 2 s, 4 s backoff, which is
   * what made the old guard tests take 14 s.)
   */
  offline<T>(fn: () => Promise<T>): Promise<T>;
}

let watch: StackWatch | null = null;

/** Records what this process asks of the local stack. Install before importing a route. */
export function watchStack(): StackWatch {
  if (watch) return watch;
  const { apiUrl } = useLocalStack();
  const stackOrigin = new URL(apiUrl).origin;
  const inner = globalThis.fetch; // the local-only fetch useLocalStack() installed
  let writes: string[] = [];
  let outside: string[] = [];
  let offline = false;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
    const isLocal = url.hostname === "127.0.0.1" || url.hostname === "localhost";
    if (!isLocal) outside.push(`${method} ${url.origin}${url.pathname}`);
    if (url.origin === stackOrigin) {
      if (method !== "GET" && method !== "HEAD") writes.push(`${method} ${url.pathname}`);
      if (offline && !url.pathname.startsWith("/auth/v1/"))
        return Response.json({ message: "The test took the database offline." }, { status: 400 });
    }
    return inner(input, init);
  }) as typeof fetch;
  watch = {
    writes: () => writes.slice(),
    outside: () => outside.slice(),
    reset() {
      writes = [];
      outside = [];
    },
    async offline<T>(fn: () => Promise<T>) {
      offline = true;
      try {
        return await fn();
      } finally {
        offline = false;
      }
    },
  };
  return watch;
}

/**
 * Lets work a route started without awaiting (a notification, a log write)
 * reach the network: two turns of the event loop, after every pending promise.
 */
export const settle = async () => {
  for (let i = 0; i < 2; i++) await new Promise((resolve) => setImmediate(resolve));
};

// ── Tokens the sign-in service rejects ───────────────────────────────────────

const b64url = (s: string) => Buffer.from(s).toString("base64url");
const claimsOf = (token: string) =>
  JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString()) as Record<string, unknown>;

/** The player's real token with its user id changed to someone else's; the signature no longer matches. */
export function tamperedToken(player: TestPlayer, otherId: string): string {
  const [header, , signature] = player.token.split(".");
  return [header, b64url(JSON.stringify({ ...claimsOf(player.token), sub: otherId })), signature].join(".");
}

/**
 * The local stack's JWT secret (the Supabase CLI's fixed local default, or
 * SUPABASE_JWT_SECRET). Proven against the anon key's signature, so a token it
 * signs is one the sign-in service would accept but for its claims.
 */
function localJwtSecret(): string {
  const { anonKey } = useLocalStack();
  const secret = process.env.SUPABASE_JWT_SECRET ?? "super-secret-jwt-token-with-at-least-32-characters-long";
  const [header, payload, signature] = anonKey.split(".");
  const expected = createHmac("sha256", secret).update(`${header}.${payload}`).digest("base64url");
  if (expected !== signature)
    throw new Error("Unknown local JWT secret: set SUPABASE_JWT_SECRET from `supabase status`.");
  return secret;
}

/** A correctly signed token for the player whose `exp` is `secondsAgo` in the past. */
export function expiredToken(player: TestPlayer, secondsAgo = 600): string {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = b64url(JSON.stringify({ ...claimsOf(player.token), iat: now - 3600, exp: now - secondsAgo }));
  const signature = createHmac("sha256", localJwtSecret()).update(`${header}.${payload}`).digest("base64url");
  return `${header}.${payload}.${signature}`;
}

// ── Notifications: starting and ending states ────────────────────────────────

function check<T extends { error: { message: string } | null }>(res: T, what: string): T {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res;
}

export interface NotificationRow {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  read: boolean;
  created_at: string;
}

/** Starting state: notifications for `userId`, each `minutesAgo` old (default: 1, 2, 3 … minutes). Returns ids in the given order. */
export async function addNotifications(
  userId: string,
  rows: (Partial<Omit<NotificationRow, "id" | "created_at">> & { minutesAgo?: number })[] = [{}],
): Promise<string[]> {
  const { admin } = useLocalStack();
  const base = Date.now();
  const { data } = check(
    await admin
      .from("in_app_notifications")
      .insert(
        rows.map(({ minutesAgo, ...row }, i) => ({
          user_id: userId,
          type: "coins",
          title: `Note ${i}`,
          body: null,
          link: null,
          read: false,
          ...row,
          created_at: new Date(base - (minutesAgo ?? i + 1) * 60_000).toISOString(),
        })),
      )
      .select("id"),
    "add notifications",
  );
  // Inserted rows come back in insert order.
  return (data as { id: string }[]).map((r) => r.id);
}

/** Ending state: every notification `userId` has, newest first. */
export async function notificationsOf(userId: string): Promise<NotificationRow[]> {
  const { admin } = useLocalStack();
  const { data } = check(
    await admin
      .from("in_app_notifications")
      .select("id, type, title, body, link, read, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false }),
    "read notifications",
  );
  return data as NotificationRow[];
}

/** Ending state: the ids of `userId`'s unread notifications, newest first. */
export const unreadOf = async (userId: string) =>
  (await notificationsOf(userId)).filter((n) => !n.read).map((n) => n.id);

const joinCode = () => randomUUID().replaceAll("-", "").slice(0, 8).toUpperCase();

/** Starting state: a head-to-head match hosted by `hostId`, with `guestId` seated if given. Returns its id. */
export async function matchWith(hostId: string, guestId: string | null = null): Promise<string> {
  const { admin } = useLocalStack();
  const { data } = check(
    await admin
      .from("matches")
      .insert({ code: joinCode(), category: "modern-day", host_id: hostId, host_name: "Host", guest_id: guestId })
      .select("id")
      .single(),
    "add match",
  );
  return (data as { id: string }).id;
}

/** Starting state: a waiting group draft hosted by `hostId`, with `memberIds` seated (the host isn't seated unless listed). */
export async function groupWith(hostId: string, memberIds: string[] = []): Promise<string> {
  const { admin } = useLocalStack();
  const { data } = check(
    await admin
      .from("group_matches")
      .insert({ code: joinCode(), category: "modern-day", size: 4, host_id: hostId, host_name: "Host" })
      .select("id")
      .single(),
    "add group",
  );
  const id = (data as { id: string }).id;
  if (memberIds.length) {
    check(
      await admin
        .from("group_members")
        .insert(memberIds.map((userId, i) => ({ match_id: id, user_id: userId, name: `Seat ${i + 1}` }))),
      "add group members",
    );
  }
  return id;
}

/** Starting state: `userId`'s display name. */
export async function setDisplayName(userId: string, name: string) {
  const { admin } = useLocalStack();
  check(await admin.from("profiles").update({ display_name: name }).eq("id", userId), "set display name");
}
