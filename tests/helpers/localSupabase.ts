/**
 * API tests run the real route handlers against the local Supabase stack
 * (`supabase start`): real Postgres built from db/schema/, the real data API
 * and the real sign-in service. Nothing here can reach production: the stack's
 * address must be on this machine, or every API test stops.
 *
 * Usage, at the top of an API test file, before importing a route:
 *   const { admin } = useLocalStack();
 *   let POST: (r: Request) => Promise<Response>;
 *   before(async () => ({ POST } = await import("@/app/api/purchase/route")));
 */
import { execFileSync } from "node:child_process";
import { createHmac, randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export interface LocalStack {
  apiUrl: string;
  anonKey: string;
  serviceRoleKey: string;
  /** The local stack's signing key (not a production secret: it only exists on this machine). */
  jwtSecret: string;
  /** Full rights, for setting up starting states and reading ending states (the server's view). */
  admin: SupabaseClient;
}

let stack: LocalStack | null = null;

/** Settings that would let a route reach a real outside service. */
const OUTSIDE_SERVICE_KEYS = [
  "RESEND_API_KEY",
  "RESEND_FROM",
  "ANTHROPIC_API_KEY",
  "CRON_SECRET",
  "NEXT_PUBLIC_SITE_URL",
];

/** Every request from the test process must go to this machine; anything else throws. */
function refuseRemoteRequests() {
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    if (url.hostname !== "127.0.0.1" && url.hostname !== "localhost") {
      throw new Error(`An API test tried to reach ${url.origin}; tests may only call the local stack.`);
    }
    return realFetch(input, init);
  }) as typeof fetch;
}

/**
 * Points the app's Supabase settings at the local stack and returns it. Call it
 * before importing any route: the server's admin client is created once, from
 * these settings, on first use.
 */
export function useLocalStack(): LocalStack {
  if (stack) return stack;
  let status: Record<string, string>;
  try {
    // `npm run test:api` reads the status once for every file (saves ~1 s per file); a single file run asks the CLI.
    status = JSON.parse(
      process.env.LOCAL_SUPABASE_STATUS ||
        execFileSync("supabase", ["status", "-o", "json"], { encoding: "utf8", stdio: "pipe" }),
    );
  } catch {
    throw new Error("The local Supabase stack isn't running. Start Docker Desktop, then run `supabase start`.");
  }
  const apiUrl = status.API_URL;
  const host = new URL(apiUrl).hostname;
  if (host !== "127.0.0.1" && host !== "localhost") {
    throw new Error(`Refusing to run API tests against ${apiUrl}: only a local stack is allowed.`);
  }
  process.env.NEXT_PUBLIC_SUPABASE_URL = apiUrl;
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = status.ANON_KEY;
  process.env.SUPABASE_SERVICE_ROLE_KEY = status.SERVICE_ROLE_KEY;
  // No real email, AI or other outside service from a test, even if the shell has keys set.
  for (const key of OUTSIDE_SERVICE_KEYS) delete process.env[key];
  refuseRemoteRequests();
  const admin = createClient(apiUrl, status.SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  stack = {
    apiUrl,
    anonKey: status.ANON_KEY,
    serviceRoleKey: status.SERVICE_ROLE_KEY,
    jwtSecret: status.JWT_SECRET,
    admin,
  };
  return stack;
}

export interface TestPlayer {
  id: string;
  /** A real access token from the sign-in service, as the browser sends it. */
  token: string;
}

/**
 * Starting state: a brand-new signed-up player (their profile made by the
 * schema's trigger), signed in. Email and password are random and only exist
 * in the local stack.
 */
export async function newSignedInPlayer(name = "Test GM"): Promise<TestPlayer> {
  return localTokenFor(await newLocalAccount(name));
}

/**
 * A new account (the schema's trigger makes its profile), made straight in the
 * local database by `local_test_new_player` (supabase/local-only.sql): the
 * sign-in service takes ~0.5 s per account and overloads when hundreds of tests
 * start at once. The token from `localTokenFor` is checked by the real sign-in
 * service (tests/api/setup/signIn.test.ts shows it's treated like a signed-in one).
 */
export async function newLocalAccount(name = "Test GM"): Promise<string> {
  const { admin } = useLocalStack();
  const { data, error } = await admin.rpc("local_test_new_player", { full_name: name });
  if (error || typeof data !== "string") {
    throw new Error(
      `local_test_new_player: ${error?.message ?? "no id"}. If it's missing, load supabase/local-only.sql ` +
        "(`supabase db reset`, or psql it into the running stack).",
    );
  }
  return data;
}

/** A token for an existing account, signed with the local stack's key: what sign-in would return, valid 10 minutes. */
export function localTokenFor(id: string): TestPlayer {
  const { jwtSecret } = useLocalStack();
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
  // The real time even when a test freezes Date (mock.timers): the sign-in service checks `exp` against its own clock.
  const now = Math.floor((performance.timeOrigin + performance.now()) / 1000);
  const claims = { sub: id, role: "authenticated", aud: "authenticated", iat: now, exp: now + 600 };
  const unsigned = `${b64({ alg: "HS256", typ: "JWT" })}.${b64(claims)}`;
  return { id, token: `${unsigned}.${createHmac("sha256", jwtSecret).update(unsigned).digest("base64url")}` };
}

/** A POST to a route, as the browser sends it: JSON body, the player's token if any. */
export function post(path: string, body: unknown, player?: TestPlayer | null): Request {
  return new Request(`http://localhost${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(player ? { authorization: `Bearer ${player.token}` } : {}),
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

/** Reads a response that must be an error: `{ error: string }` and nothing else, with `status`. */
export async function errorOf(res: Response): Promise<{ status: number; error: string }> {
  const json = (await res.json()) as Record<string, unknown>;
  if (Object.keys(json).join() !== "error" || typeof json.error !== "string") {
    throw new Error(`expected { error }, got ${JSON.stringify(json)} (${res.status})`);
  }
  return { status: res.status, error: json.error };
}

/** A short tag, unique per call, to put in names so a search only sees this test's players. */
export const uniqueTag = () => `t${randomUUID().replaceAll("-", "").slice(0, 10)}`;

/**
 * Starting state on the local Supabase stack: an account whose profile has this
 * display name (and username). Returns its id. Not signed in.
 */
export async function localProfileNamed(display: string, username: string | null = null): Promise<string> {
  const { admin } = useLocalStack();
  const id = await newLocalAccount();
  const { error } = await admin.from("profiles").update({ display_name: display, username }).eq("id", id);
  if (error) throw new Error(`profile: ${error.message}`);
  return id;
}

/** A supabase-js client as the browser has it: the anon key plus the player's token. `fetch` may be replaced. */
export function localPlayerClient(player: TestPlayer, fetchImpl: typeof fetch = fetch): SupabaseClient {
  const { apiUrl, anonKey } = useLocalStack();
  return createClient(apiUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${player.token}` }, fetch: fetchImpl },
  });
}
