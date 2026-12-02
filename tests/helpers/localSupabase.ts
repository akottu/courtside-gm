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
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export interface LocalStack {
  apiUrl: string;
  anonKey: string;
  serviceRoleKey: string;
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
  stack = { apiUrl, anonKey: status.ANON_KEY, serviceRoleKey: status.SERVICE_ROLE_KEY, admin };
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
  const { admin, apiUrl, anonKey } = useLocalStack();
  const email = `${randomUUID()}@example.test`;
  const password = randomUUID();
  const created = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: name },
  });
  if (created.error || !created.data.user) throw new Error(`createUser: ${created.error?.message}`);
  const browser = createClient(apiUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const signedIn = await browser.auth.signInWithPassword({ email, password });
  if (signedIn.error || !signedIn.data.session) throw new Error(`signIn: ${signedIn.error?.message}`);
  return { id: created.data.user.id, token: signedIn.data.session.access_token };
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
  const created = await admin.auth.admin.createUser({ email: `${randomUUID()}@example.test`, email_confirm: true });
  if (created.error || !created.data.user) throw new Error(`createUser: ${created.error?.message}`);
  const id = created.data.user.id;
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
